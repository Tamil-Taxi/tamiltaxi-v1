// End-to-end: driver registration, profile and account features (same set-up as app.e2e-spec.ts: Postgres + Redis).
// The e2e config runs the files one after another (they share the test database and Redis).
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/core/prisma/prisma.service.js';
import { RedisService } from '../src/core/redis/redis.service.js';
import { accessKey, blockedFlagKey } from '../src/core/auth/user-access.service.js';
import { FileStorageService } from '../src/core/storage/file-storage.service.js';
import { DocumentExpiryService } from '../src/modules/kyc/document-expiry.service.js';
import { riderLastPinKey } from '../src/modules/drivers/last-location.js';
import { NotifierService } from '../src/modules/notifications/notifier.service.js';
import { PushService } from '../src/modules/notifications/push.service.js';
import { TripEventsService } from '../src/modules/realtime/trip-events.service.js';
import { ADMIN_PHONE, ownerLogin } from './admin-auth.js';

/** A stored photo so drivers approved directly in the database may go online (photo required on apps from 0.1.2). */
const E2E_PHOTO = '00000000-0000-4000-8000-00000000e2e0.jpg';
/** Smallest valid JPEG header bytes: enough for storage (it only checks the type). */
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
const AT = { lat: 11.019, lng: 76.973 };

type Auth = { Authorization: string };

/** Random valid number plate (plates are unique and the test database keeps earlier runs' drivers). */
function randomPlate(): string {
  const letter = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return `TN ${10 + Math.floor(Math.random() * 90)} ${letter()}${letter()}${letter()} ${Math.floor(1000 + Math.random() * 8999)}`;
}

/** Random valid Indian mobile number so runs don't collide. */
function phone(): string {
  return `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;
}

describe('Tamil Taxi features (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    process.env.OTP_DEV_MODE = 'true';
    process.env.ADMIN_PHONES = ADMIN_PHONE;
    process.env.GOOGLE_MAPS_API_KEY = '';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1', { exclude: ['health', 'health/ready'] });
    await app.init();
    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
    const keys = [...(await redis.keys('otp:*')), ...(await redis.keys('driver:*')), ...(await redis.keys('h3:*')), ...(await redis.keys('dispatch:*'))];
    if (keys.length) await redis.del(...keys);
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app.close();
  });

  async function login(p = phone()): Promise<{ auth: Auth; userId: string; phone: string; isNewUser: boolean }> {
    await http.post('/v1/auth/otp').send({ phone: p }).expect(200);
    const res = await http.post('/v1/auth/verify').send({ phone: p, code: '123456' }).expect(200);
    return { auth: { Authorization: `Bearer ${res.body.accessToken as string}` }, userId: res.body.user.id as string, phone: p, isNewUser: res.body.isNewUser as boolean };
  }

  let adminHeaders: Auth | null = null;
  /** The test owner's panel token (email and password), signed in once. */
  async function adminAuth(): Promise<Auth> {
    adminHeaders ??= await ownerLogin(http, prisma);
    return adminHeaders;
  }

  function registration(plate = randomPlate()): Record<string, string> {
    return { name: 'Kavin R', workType: 'RIDES', vehicleKind: 'AUTO', vehicleModel: 'Bajaj RE', vehicleColor: 'Green', plate, upiId: 'kavin@okaxis' };
  }

  /** A registered driver (PENDING); returns their token and ids. */
  async function newDriver(): Promise<{ auth: Auth; driverId: string; userId: string; plate: string }> {
    const plate = randomPlate();
    const { auth } = await login();
    const res = await http.post('/v1/drivers').set(auth).send(registration(plate)).expect(201);
    return { auth: { Authorization: `Bearer ${res.body.accessToken as string}` }, driverId: res.body.driver.id, userId: res.body.driver.userId, plate };
  }

  /** A trip row (no dispatch): [kind] between [passengerId] and [driverId] in [status]. */
  async function tripRow(params: { passengerId: string; driverId?: string; kind?: 'RIDE' | 'PARCEL'; status: string }): Promise<string> {
    const trip = await prisma.trip.create({
      data: {
        kind: params.kind ?? 'PARCEL',
        status: params.status as 'SEARCHING',
        passengerId: params.passengerId,
        driverId: params.driverId,
        vehicleKind: 'GOODS_BIKE',
        pickupName: 'Gandhipuram',
        pickupAddr: 'Gandhipuram, Coimbatore',
        pickupLat: 11.0183,
        pickupLng: 76.9725,
        dropName: 'Brookefields',
        dropAddr: 'Brookefields Mall, Coimbatore',
        dropLat: 11.009,
        dropLng: 76.96,
        distanceKm: 2.1,
        durationMin: 9,
        fare: { total: 45 },
        fareTotal: 45,
        otp: '7153',
      },
    });
    return trip.id;
  }

  /** An approved driver with a photo (may go online). */
  async function approvedDriver(): Promise<{ auth: Auth; driverId: string; userId: string; plate: string }> {
    const d = await newDriver();
    await prisma.driver.update({ where: { id: d.driverId }, data: { status: 'APPROVED', photoFile: E2E_PHOTO } });
    return d;
  }

  describe('driver registration (POST /drivers)', () => {
    it('answers a repeated registration with the same driver and a fresh token', async () => {
      const { auth, userId } = await login();
      const body = registration();
      const first = await http.post('/v1/drivers').set(auth).send(body).expect(201);
      // The app lost the answer and retries with its old (passenger) token: same driver, 200, a working token.
      const again = await http.post('/v1/drivers').set(auth).send(body).expect(200);
      expect(again.body.driver.id).toBe(first.body.driver.id);
      const me = await http.get('/v1/drivers/me').set({ Authorization: `Bearer ${again.body.accessToken as string}` }).expect(200);
      expect(me.body.id).toBe(first.body.driver.id);
      // One driver.
      expect(await prisma.driver.count({ where: { userId } })).toBe(1);
    });

    it('refuses a plate another driver has, with a clear message', async () => {
      const taken = await newDriver();
      const { auth } = await login();
      const res = await http.post('/v1/drivers').set(auth).send(registration(taken.plate.toLowerCase())).expect(409);
      expect(res.body.message).toBe('This number plate is already registered');
    });

    it('refuses an admin (it would demote them)', async () => {
      const admin = await adminAuth();
      await http.post('/v1/drivers').set(admin).send(registration()).expect(403);
      expect((await http.get('/v1/me').set(admin).expect(200)).body.role).toBe('ADMIN');
    });
  });

  describe('Tamil Taxi Operator (car owners)', () => {
    async function operatorLogin(name: string): Promise<{ auth: Auth; userId: string; phone: string }> {
      const p = phone();
      await http.post('/v1/auth/otp').send({ phone: p, app: 'operator' }).expect(200);
      const res = await http.post('/v1/auth/verify').send({ phone: p, code: '123456', app: 'operator' }).expect(200);
      const auth = { Authorization: `Bearer ${res.body.accessToken as string}` };
      expect((await http.get('/v1/operator').set(auth).expect(200)).body).toEqual({ operator: null });
      await http.get('/v1/operator/drivers').set(auth).expect(403);
      await http.put('/v1/operator').set(auth).send({ name }).expect(200);
      return { auth, userId: res.body.user.id as string, phone: p };
    }
    const phoneOf = async (userId: string): Promise<string> => (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).phone;
    const finished = async (driverId: string, passengerId: string, fareTotal: number, endedAt: Date): Promise<void> => {
      const id = await tripRow({ passengerId, driverId, kind: 'RIDE', status: 'COMPLETED' });
      await prisma.trip.update({ where: { id }, data: { fareTotal, endedAt } });
    };

    it('shows a driver only after they accept, from then on, and never the passenger', async () => {
      const o = await operatorLogin('Selvam Cars');
      const d = await approvedDriver();
      const rider = await login();
      await prisma.user.update({ where: { id: rider.userId }, data: { name: 'Secret Rider' } });
      await finished(d.driverId, rider.userId, 500, new Date());

      const { linkId } = (await http.post('/v1/operator/invites').set(o.auth).send({ phone: await phoneOf(d.userId) }).expect(201)).body;
      await http.post('/v1/operator/invites').set(o.auth).send({ phone: await phoneOf(d.userId) }).expect(409);
      expect((await http.get('/v1/operator/drivers').set(o.auth).expect(200)).body.items).toMatchObject([{ linkId, acceptedAt: null, driver: null }]);
      await http.get(`/v1/operator/drivers/${d.driverId}/earnings`).set(o.auth).expect(404);

      // Another driver can't accept it.
      const other = await newDriver();
      await http.post(`/v1/drivers/me/operator/${linkId}/accept`).set(other.auth).expect(404);
      expect((await http.get('/v1/drivers/me/operator').set(d.auth).expect(200)).body).toEqual({ current: null, invites: [{ linkId, name: 'Selvam Cars', phone: `+91${o.phone}` }] });
      await http.post(`/v1/drivers/me/operator/${linkId}/accept`).set(d.auth).expect(204);
      await finished(d.driverId, rider.userId, 120, new Date());
      await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(200);

      const [item] = (await http.get('/v1/operator/drivers?period=week').set(o.auth).expect(200)).body.items;
      expect(item.driver).toMatchObject({ id: d.driverId, plate: d.plate, isOnline: true, isOnTrip: false, total: 120, rides: 1, km: 2.1, location: AT });
      const earnings = (await http.get(`/v1/operator/drivers/${d.driverId}/earnings?period=week`).set(o.auth).expect(200)).body;
      expect(earnings).toMatchObject({ total: 120, rides: 1, trips: [{ fare: 120 }] });
      expect(JSON.stringify([item, earnings])).not.toContain('Secret Rider');

      // Nobody else's operator sees them, and a driver has one operator at a time.
      const second = await operatorLogin('Other Cars');
      await http.get(`/v1/operator/drivers/${d.driverId}/earnings`).set(second.auth).expect(404);
      await http.delete(`/v1/operator/links/${linkId}`).set(second.auth).expect(404);
      const invite2 = (await http.post('/v1/operator/invites').set(second.auth).send({ phone: await phoneOf(d.userId) }).expect(201)).body;
      await http.post(`/v1/drivers/me/operator/${invite2.linkId as string}/accept`).set(d.auth).expect(409);

      // Leaving ends it all.
      await http.delete(`/v1/drivers/me/operator/${linkId}`).set(d.auth).expect(204);
      expect((await http.get('/v1/operator/drivers').set(o.auth).expect(200)).body.items).toEqual([]);
      await http.get(`/v1/operator/drivers/${d.driverId}/earnings`).set(o.auth).expect(404);
    }, 20_000);

    it('lets two drivers of one operator share a car, one online at a time', async () => {
      const o = await operatorLogin('Selvam Cars');
      const day = await approvedDriver();
      const night = await login();
      const night2 = { ...registration(day.plate), vehicleModel: 'Typed wrong' };
      const link = async (p: string): Promise<string> => (await http.post('/v1/operator/invites').set(o.auth).send({ phone: p }).expect(201)).body.linkId;

      const dayLink = await link(await phoneOf(day.userId));
      const nightLink = await link(night.phone);
      // The day driver hasn't accepted: their car can't be taken.
      await http.post('/v1/drivers').set(night.auth).send(night2).expect(409);
      expect(await prisma.driver.count({ where: { userId: night.userId } })).toBe(0);
      await http.post(`/v1/drivers/me/operator/${dayLink}/accept`).set(day.auth).expect(204);

      const res = await http.post('/v1/drivers').set(night.auth).send(night2).expect(201);
      const nightAuth = { Authorization: `Bearer ${res.body.accessToken as string}` };
      const nightId = res.body.driver.id as string;
      expect(res.body.driver).toMatchObject({ plate: day.plate, vehicleModel: 'Bajaj RE' });
      expect(await prisma.vehicle.findUniqueOrThrow({ where: { plate: day.plate }, include: { drivers: true } })).toMatchObject({ ownerId: day.driverId, drivers: expect.objectContaining({ length: 2 }) });
      await prisma.driver.update({ where: { id: nightId }, data: { status: 'APPROVED', photoFile: E2E_PHOTO } });

      // Not before accepting the invite.
      expect((await http.post('/v1/drivers/me/online').set(nightAuth).send(AT).expect(403)).body.code).toBe('CAR_NOT_YOURS');
      await http.post(`/v1/drivers/me/operator/${nightLink}/accept`).set(nightAuth).expect(204);
      const both = await Promise.all([http.post('/v1/drivers/me/online').set(nightAuth).send(AT), http.post('/v1/drivers/me/online').set(day.auth).send(AT)]);
      expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
      await http.post('/v1/drivers/me/offline').set(day.auth).expect(200);
      await http.post('/v1/drivers/me/online').set(nightAuth).send(AT).expect(200);
      expect((await http.post('/v1/drivers/me/online').set(day.auth).send(AT).expect(409)).body.code).toBe('CAR_IN_USE');

      // The admin list shows the car once, with both drivers.
      const list = (await http.get(`/v1/admin/vehicles?q=${encodeURIComponent(day.plate)}`).set(await adminAuth()).expect(200)).body;
      expect(list.items).toHaveLength(1);
      expect(list.items[0].drivers.map((x: { id: string }) => x.id)).toEqual([day.driverId, nightId]);

      // Taken off the list: offline, and not with this car again.
      await http.delete(`/v1/operator/links/${nightLink}`).set(o.auth).expect(204);
      expect((await prisma.driver.findUniqueOrThrow({ where: { id: nightId } })).isOnline).toBe(false);
      await http.post('/v1/drivers/me/online').set(nightAuth).send(AT).expect(403);
      await http.post('/v1/drivers/me/online').set(day.auth).send(AT).expect(200);
    }, 20_000);

    it('goes with a deleted account', async () => {
      const o = await operatorLogin('Selvam Cars');
      const d = await newDriver();
      const { linkId } = (await http.post('/v1/operator/invites').set(o.auth).send({ phone: await phoneOf(d.userId) }).expect(201)).body;
      await http.post(`/v1/drivers/me/operator/${linkId as string}/accept`).set(d.auth).expect(204);
      await http.delete('/v1/me').set(d.auth);
      expect(await prisma.operatorDriver.count({ where: { id: linkId } })).toBe(0);
      await http.delete('/v1/me').set(o.auth);
      expect(await prisma.operator.count({ where: { userId: o.userId } })).toBe(0);
    });
  });

  describe('riders list (GET /admin/passengers)', () => {
    it('lists a driver once they book a ride in the rider app', async () => {
      const admin = await adminAuth();
      const d = await newDriver();
      const { phone: p } = await prisma.user.findUniqueOrThrow({ where: { id: d.userId }, select: { phone: true } });
      const listed = async (): Promise<boolean> =>
        ((await http.get('/v1/admin/passengers').query({ q: p }).set(admin).expect(200)).body.items as { id: string }[]).some((u) => u.id === d.userId);
      expect(await listed()).toBe(false);
      await tripRow({ passengerId: d.userId, kind: 'RIDE', status: 'COMPLETED' });
      expect(await listed()).toBe(true);
    });

    it('keeps unfinished sign-ups and deleted accounts apart from signed-up riders', async () => {
      const admin = await adminAuth();
      const rider = await login();
      const ids = async (query: Record<string, string>): Promise<string[]> =>
        ((await http.get('/v1/admin/passengers').query({ pageSize: 100, ...query }).set(admin).expect(200)).body.items as { id: string }[]).map((u) => u.id);
      const signedUp = async (): Promise<number> => (await http.get('/v1/admin/stats').set(admin).expect(200)).body.passengers as number;

      // Phone verified, name never entered: only under "unfinished".
      expect(await ids({})).not.toContain(rider.userId);
      expect(await ids({ signup: 'unfinished' })).toContain(rider.userId);
      const before = await signedUp();

      await http.patch('/v1/me').set(rider.auth).send({ name: 'Meena' }).expect(200);
      expect(await ids({})).toContain(rider.userId);
      expect(await ids({ signup: 'unfinished' })).not.toContain(rider.userId);
      expect(await signedUp()).toBe(before + 1);

      await http.delete('/v1/me').set(rider.auth).expect(204);
      expect(await ids({})).not.toContain(rider.userId);
      expect(await ids({ signup: 'deleted' })).toContain(rider.userId);
      expect(await signedUp()).toBe(before);
      await http.get('/v1/admin/passengers').query({ signup: 'bogus' }).set(admin).expect(400);

      // Never named but has booked (an older app): still a rider, never hidden as unfinished.
      const booked = await login();
      await tripRow({ passengerId: booked.userId, kind: 'RIDE', status: 'COMPLETED' });
      expect(await ids({})).toContain(booked.userId);
      expect(await ids({ signup: 'unfinished' })).not.toContain(booked.userId);
    });
  });

  describe('reminder messages (Engage › Automations)', () => {
    it('lists the built-in messages, refuses a word the reminder cannot fill, and adds, switches off and deletes one', async () => {
      const admin = await adminAuth();
      const list = async () => (await http.get('/v1/admin/reminder-messages').set(admin).expect(200)).body as { id: string; kind: string; isActive: boolean; sent30d: number }[];
      const before = await list();
      expect(before.map((m) => m.id)).toEqual(expect.arrayContaining(['rm_search_local_1', 'rm_search_outstation_1', 'rm_routine_1']));
      expect(before.every((m) => typeof m.sent30d === 'number')).toBe(true);

      const refused = await http.post('/v1/admin/reminder-messages').set(admin).send({ kind: 'SEARCH_LOCAL', title: 'Your {time} ride', body: 'Book now' }).expect(400);
      expect(refused.body.message).toMatch(/\{time\} can't be used here/);

      const created = (await http.post('/v1/admin/reminder-messages').set(admin).send({ kind: 'SEARCH_LOCAL', title: ' Still going to {drop}? ', body: 'Drivers are close by.' }).expect(201)).body;
      expect(created).toMatchObject({ kind: 'SEARCH_LOCAL', title: 'Still going to {drop}?', isActive: true });
      expect((await http.patch(`/v1/admin/reminder-messages/${created.id}`).set(admin).send({ isActive: false }).expect(200)).body.isActive).toBe(false);
      await http.delete(`/v1/admin/reminder-messages/${created.id}`).set(admin).expect(204);
      await http.delete(`/v1/admin/reminder-messages/${created.id}`).set(admin).expect(404);
      expect((await list()).some((m) => m.id === created.id)).toBe(false);
    });
  });

  describe('replaced driver files', () => {
    const exists = (name: string | null) => app.get(FileStorageService).open(name ?? '').then(() => true, () => false);

    it('deletes a profile photo once it is replaced, never one still in use', async () => {
      const d = await approvedDriver();
      await prisma.driver.update({ where: { id: d.driverId }, data: { photoFile: null } });
      const admin = await adminAuth();
      const send = async () => {
        await http.post('/v1/drivers/me/photo').set(d.auth).attach('file', JPEG, { filename: 'p.jpg', contentType: 'image/jpeg' }).expect(200);
        return (await prisma.driver.findUniqueOrThrow({ where: { id: d.driverId } })).pendingPhotoFile!;
      };
      const review = (isApproved: boolean) => http.post(`/v1/admin/drivers/${d.driverId}/photo`).set(admin).send({ isApproved }).expect(200);

      const first = await send();
      await review(true);
      // Waiting for the admin: riders still see the first one. Sending another replaces only the waiting one.
      const second = await send();
      const third = await send();
      expect([await exists(first), await exists(second), await exists(third)]).toEqual([true, false, true]);
      await review(true);
      expect([await exists(first), await exists(third)]).toEqual([false, true]);
      // Rejected: the new one goes, the current one stays.
      const fourth = await send();
      await review(false);
      expect([await exists(third), await exists(fourth)]).toEqual([true, false]);

      // A photo another driver also has stays.
      const other = await approvedDriver();
      await prisma.driver.update({ where: { id: other.driverId }, data: { photoFile: third } });
      await send();
      await review(true);
      expect(await exists(third)).toBe(true);
    });

    it('deletes a document when a new one is uploaded, and the RC when the plate changes', async () => {
      const d = await approvedDriver();
      const send = async () => {
        await http.post('/v1/drivers/me/documents/VEHICLE_RC').set(d.auth).attach('file', JPEG, { filename: 'rc.jpg', contentType: 'image/jpeg' }).expect(201);
        return (await prisma.kycDocument.findUniqueOrThrow({ where: { driverId_type: { driverId: d.driverId, type: 'VEHICLE_RC' } } })).fileUrl;
      };
      const first = await send();
      const second = await send();
      expect([await exists(first), await exists(second)]).toEqual([false, true]);
      await http.patch('/v1/drivers/me').set(d.auth).send({ plate: randomPlate() }).expect(200);
      expect(await exists(second)).toBe(false);
    });
  });

  describe('profile edits (PATCH /drivers/me)', () => {
    it('a new plate after approval sends the driver back to pending, offline, with the RC to upload again', async () => {
      const d = await approvedDriver();
      await prisma.kycDocument.update({ where: { driverId_type: { driverId: d.driverId, type: 'VEHICLE_RC' } }, data: { status: 'VERIFIED', fileUrl: 'old-rc.jpg' } });
      await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(200);
      expect(await redis.get(`driver:cell:${d.driverId}`)).not.toBeNull();

      // Model, colour and UPI change freely; the same plate typed differently is not a change.
      const same = await http.patch('/v1/drivers/me').set(d.auth).send({ vehicleColor: 'Yellow', upiId: 'kavin@oksbi', plate: d.plate.replace(/\s+/g, '').toLowerCase() }).expect(200);
      expect(same.body).toMatchObject({ status: 'APPROVED', isOnline: true, vehicleColor: 'Yellow', plate: d.plate });

      const plate = randomPlate();
      const res = await http.patch('/v1/drivers/me').set(d.auth).send({ plate: plate.toLowerCase() }).expect(200);
      expect(res.body).toMatchObject({ status: 'PENDING', isOnline: false, plate });
      const rc = await prisma.kycDocument.findUniqueOrThrow({ where: { driverId_type: { driverId: d.driverId, type: 'VEHICLE_RC' } } });
      expect(rc).toMatchObject({ status: 'NOT_UPLOADED', fileUrl: null, rejectReason: `Upload the RC of your new vehicle (${plate})` });
      // Out of dispatch like going offline, and it shows in the admin history.
      expect(await redis.get(`driver:cell:${d.driverId}`)).toBeNull();
      expect((await redis.get(`driver:state:${d.driverId}`)) ?? '').not.toMatch(/^1\|/);
      const history = (await http.get(`/v1/admin/users/${d.userId}/activity`).set(await adminAuth()).expect(200)).body as { summary: string }[];
      expect(history.map((h) => h.summary)).toContain(`New plate ${plate} in the app: RC to upload again`);
      // The rider page's history leaves the driver profile out.
      const asRider = (await http.get(`/v1/admin/users/${d.userId}/activity`).query({ side: 'rider' }).set(await adminAuth()).expect(200)).body as { summary: string }[];
      expect(asRider.map((h) => h.summary)).not.toContain(`New plate ${plate} in the app: RC to upload again`);
      await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(403);
    });

    it("refuses another driver's plate", async () => {
      const [a, b] = [await approvedDriver(), await newDriver()];
      const res = await http.patch('/v1/drivers/me').set(b.auth).send({ plate: a.plate }).expect(409);
      expect(res.body.message).toBe('This number plate is already registered');
    });

    it('a pending driver mid sign-up just changes the plate', async () => {
      const d = await newDriver();
      const plate = randomPlate();
      expect((await http.patch('/v1/drivers/me').set(d.auth).send({ plate }).expect(200)).body).toMatchObject({ status: 'PENDING', plate });
      // Nothing uploaded yet: no reason shown on the RC.
      const rc = await prisma.kycDocument.findUniqueOrThrow({ where: { driverId_type: { driverId: d.driverId, type: 'VEHICLE_RC' } } });
      expect(rc).toMatchObject({ status: 'NOT_UPLOADED', rejectReason: null });
    });
  });

  describe('vehicle records', () => {
    it('sign-up makes a vehicle record owned by the driver, with make, year and fuel; date of birth on the user', async () => {
      const { auth } = await login();
      const plate = randomPlate();
      const extra = { vehicleMake: 'Bajaj', vehicleYear: 2022, vehicleFuel: 'PETROL_CNG', dateOfBirth: '1990-05-20' };
      const res = await http.post('/v1/drivers').set(auth).send({ ...registration(plate.replace(/\s+/g, '-')), ...extra }).expect(201);
      const me = (await http.get('/v1/drivers/me').set({ Authorization: `Bearer ${res.body.accessToken as string}` }).expect(200)).body;
      expect(me.vehicle).toMatchObject({ id: me.vehicleId, kind: 'AUTO', make: 'Bajaj', model: 'Bajaj RE', year: 2022, fuel: 'PETROL_CNG', color: 'Green', plate, ownerId: me.id });
      expect(me.plate).toBe(plate);
      expect(me.user.dateOfBirth).toMatch(/^1990-05-20/);
    });

    it('refuses a driver under 18 and a model year from the future', async () => {
      const { auth } = await login();
      const now = new Date();
      const young = `${now.getUTCFullYear() - 17}-01-01`;
      expect((await http.post('/v1/drivers').set(auth).send({ ...registration(), dateOfBirth: young }).expect(400)).body.message).toEqual(['Enter your date of birth: you must be 18 or older']);
      await http.post('/v1/drivers').set(auth).send({ ...registration(), vehicleYear: now.getUTCFullYear() + 2 }).expect(400);
      await http.post('/v1/drivers').set(auth).send({ ...registration(), dateOfBirth: '1990-02-30' }).expect(400);
    });

    it('details change the vehicle in place; a new plate is another vehicle, and a plate nobody drives can be taken over', async () => {
      const d = await newDriver();
      const first = await prisma.driver.findUniqueOrThrow({ where: { id: d.driverId }, select: { vehicleId: true } });

      const edited = (await http.patch('/v1/drivers/me').set(d.auth).send({ vehicleColor: 'Black', vehicleYear: 2020, vehicleFuel: 'LPG' }).expect(200)).body;
      expect(edited).toMatchObject({ vehicleId: first.vehicleId, vehicleColor: 'Black', vehicle: { color: 'Black', year: 2020, fuel: 'LPG', plate: d.plate } });

      const plate = randomPlate();
      const moved = (await http.patch('/v1/drivers/me').set(d.auth).send({ plate, vehicleModel: 'Piaggio Ape' }).expect(200)).body;
      expect(moved.vehicleId).not.toBe(first.vehicleId);
      expect(moved.vehicle).toMatchObject({ plate, model: 'Piaggio Ape', color: 'Black', year: 2020, ownerId: d.driverId });
      // The vehicle they left stays on record, still theirs, driven by nobody.
      const left = await prisma.vehicle.findUniqueOrThrow({ where: { id: first.vehicleId! }, include: { drivers: true } });
      expect(left).toMatchObject({ plate: d.plate, ownerId: d.driverId, drivers: [] });

      // Someone else registers the plate nobody drives now (they bought it): the record becomes theirs.
      const { auth } = await login();
      const b = (await http.post('/v1/drivers').set(auth).send(registration(d.plate)).expect(201)).body.driver;
      expect(await prisma.vehicle.findUniqueOrThrow({ where: { id: first.vehicleId! } })).toMatchObject({ ownerId: b.id, model: 'Bajaj RE', color: 'Green' });
      expect(b.vehicleId).toBe(first.vehicleId);

      // An admin fix goes to the vehicle too.
      await http.patch(`/v1/admin/drivers/${d.driverId}/profile`).set(await adminAuth()).send({ vehicleModel: 'Bajaj Maxima' }).expect(200);
      expect(await prisma.vehicle.findUniqueOrThrow({ where: { plate } })).toMatchObject({ model: 'Bajaj Maxima' });
    });

    it('date of birth: the driver sets it once, then only support changes it', async () => {
      const d = await approvedDriver();
      await http.patch('/v1/drivers/me').set(d.auth).send({ dateOfBirth: '1988-11-02' }).expect(200);
      await http.patch('/v1/drivers/me').set(d.auth).send({ dateOfBirth: '1988-11-02', upiId: 'kavin@oksbi' }).expect(200);
      const res = await http.patch('/v1/drivers/me').set(d.auth).send({ dateOfBirth: '1989-11-02' }).expect(403);
      expect(res.body.message).toBe('Contact support to change your date of birth');
    });

    it('admins see the vehicle and the ones driven before, list vehicles, and fix gender, birth date and vehicle details', async () => {
      const admin = await adminAuth();
      const d = await newDriver();
      const plate = randomPlate();
      await http.patch('/v1/drivers/me').set(d.auth).send({ plate, vehicleMake: 'Piaggio', vehicleModel: 'Ape City', vehicleFuel: 'CNG' }).expect(200);

      const page = (await http.get(`/v1/admin/drivers/${d.driverId}`).set(admin).expect(200)).body;
      expect(page.vehicle).toMatchObject({ plate, make: 'Piaggio', model: 'Ape City', fuel: 'CNG' });
      // Riders and the drivers list read the make and model together from the driver row.
      expect(page.vehicleModel).toBe('Piaggio Ape City');
      expect(page.pastVehicles.map((v: { plate: string }) => v.plate)).toEqual([d.plate]);
      expect(page.ownedVehicles).toBeUndefined();

      // The list: searched by the plate typed without spaces, filtered by fuel and by who drives it.
      const list = async (query: string) => (await http.get(`/v1/admin/vehicles?${query}`).set(admin).expect(200)).body;
      const found = await list(`q=${encodeURIComponent(plate.replace(/\s+/g, ''))}&fuel=CNG`);
      expect(found.items).toHaveLength(1);
      expect(found.items[0]).toMatchObject({ plate, drivers: [{ id: d.driverId }], owner: { id: d.driverId } });
      expect(found.counts).toEqual({ driven: 1, notDriven: 0 });
      const left = await list(`q=${encodeURIComponent(d.plate)}&driven=false`);
      expect(left.items.map((v: { plate: string }) => v.plate)).toEqual([d.plate]);
      expect(left.items[0].drivers).toEqual([]);
      expect((await list(`q=${encodeURIComponent(d.plate)}&driven=true`)).items).toEqual([]);

      await http
        .patch(`/v1/admin/drivers/${d.driverId}/profile`)
        .set(admin)
        .send({ gender: 'FEMALE', dateOfBirth: '1992-03-14', vehicleMake: 'Bajaj', vehicleYear: 2021, vehicleFuel: 'PETROL_CNG' })
        .expect(200);
      const fixed = (await http.get(`/v1/admin/drivers/${d.driverId}`).set(admin).expect(200)).body;
      expect(fixed.user).toMatchObject({ gender: 'FEMALE', dateOfBirth: expect.stringMatching(/^1992-03-14/) });
      expect(fixed.vehicle).toMatchObject({ plate, make: 'Bajaj', year: 2021, fuel: 'PETROL_CNG' });
    });
  });

  describe('admin decisions reach the driver app (driver.status)', () => {
    /** `driver.status` events sent to [driverId]'s room while [act] runs. */
    async function statusEvents(driverId: string, act: () => Promise<unknown>): Promise<unknown[]> {
      const spy = vi.spyOn(app.get(TripEventsService), 'toDriver');
      try {
        await act();
        return spy.mock.calls.filter(([id, event]) => id === driverId && event === 'driver.status').map(([, , payload]) => payload);
      } finally {
        spy.mockRestore();
      }
    }

    it('putting an online driver on hold takes them out of dispatch and tells the app', async () => {
      const admin = await adminAuth();
      const d = await approvedDriver();
      await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(200);
      const events = await statusEvents(d.driverId, () => http.patch(`/v1/admin/drivers/${d.driverId}`).set(admin).send({ status: 'ON_HOLD', reason: 'Insurance expired' }).expect(200));
      expect(events).toEqual([{ status: 'ON_HOLD', isOnline: false }]);
      expect(await redis.get(`driver:cell:${d.driverId}`)).toBeNull();
      // Reactivated: approved, still offline until they go online again.
      const back = await statusEvents(d.driverId, () => http.patch(`/v1/admin/drivers/${d.driverId}`).set(admin).send({ status: 'APPROVED' }).expect(200));
      expect(back).toEqual([{ status: 'APPROVED', isOnline: false }]);
    });

    it('taking a driver offline tells the app', async () => {
      const admin = await adminAuth();
      const d = await approvedDriver();
      await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(200);
      const events = await statusEvents(d.driverId, () => http.post(`/v1/admin/drivers/${d.driverId}/offline`).set(admin).expect(200));
      expect(events).toEqual([{ status: 'APPROVED', isOnline: false }]);
      expect(await redis.get(`driver:cell:${d.driverId}`)).toBeNull();
    });

    it('a rejected document rejects an online driver, takes them offline and tells the app', async () => {
      const admin = await adminAuth();
      const d = await approvedDriver();
      await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(200);
      await prisma.kycDocument.update({ where: { driverId_type: { driverId: d.driverId, type: 'INSURANCE' } }, data: { status: 'UNDER_REVIEW', fileUrl: 'ins.jpg' } });
      const events = await statusEvents(d.driverId, () =>
        http.post(`/v1/admin/drivers/${d.driverId}/documents/INSURANCE`).set(admin).send({ status: 'REJECTED', reason: 'Policy expired' }).expect(201),
      );
      expect(events).toEqual([{ status: 'REJECTED', isOnline: false }]);
      expect(await redis.get(`driver:cell:${d.driverId}`)).toBeNull();
      expect((await http.get('/v1/drivers/me').set(d.auth).expect(200)).body).toMatchObject({ status: 'REJECTED', isOnline: false });
    });
  });

  it("sets a driver's home city when they first go online; admins list drivers by city and change it", async () => {
    const admin = await adminAuth();
    const d = await approvedDriver();
    expect((await prisma.driver.findUniqueOrThrow({ where: { id: d.driverId } })).cityId).toBeNull();
    const none = (await http.get(`/v1/admin/drivers?city=none&q=${encodeURIComponent(d.plate)}`).set(admin).expect(200)).body;
    expect(none.items.map((x: { id: string }) => x.id)).toEqual([d.driverId]);
    await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(200);
    expect((await prisma.driver.findUniqueOrThrow({ where: { id: d.driverId } })).cityId).toBe('coimbatore');
    const inCity = (await http.get(`/v1/admin/drivers?city=coimbatore&q=${encodeURIComponent(d.plate)}`).set(admin).expect(200)).body;
    expect(inCity.items[0]).toMatchObject({ id: d.driverId, cityId: 'coimbatore' });
    // An admin moves or clears it; an unknown city is refused.
    await http.patch(`/v1/admin/drivers/${d.driverId}/profile`).set(admin).send({ cityId: 'nowhere' }).expect(400);
    await http.patch(`/v1/admin/drivers/${d.driverId}/profile`).set(admin).send({ cityId: null }).expect(200);
    expect((await prisma.driver.findUniqueOrThrow({ where: { id: d.driverId } })).cityId).toBeNull();
  });

  describe('document expiry', () => {
    /** "YYYY-MM-DD" of the IST day [days] from now. */
    const istDay = (days: number) => new Date(Date.now() + 330 * 60_000 + days * 86_400_000).toISOString().slice(0, 10);
    /** [hour]:00 IST today. */
    const istAt = (hour: number) => new Date(`${istDay(0)}T${String(hour).padStart(2, '0')}:00:00+05:30`);

    it('takes the date when verifying, reminds 30 and 7 days before, and rejects the document once expired', async () => {
      const admin = await adminAuth();
      const d = await approvedDriver();
      const where = { driverId_type: { driverId: d.driverId, type: 'INSURANCE' as const } };
      await prisma.kycDocument.update({ where, data: { status: 'UNDER_REVIEW', fileUrl: 'ins.jpg' } });
      await prisma.kycDocument.update({ where: { driverId_type: { driverId: d.driverId, type: 'VEHICLE_RC' } }, data: { status: 'VERIFIED', fileUrl: 'rc.jpg' } });
      const verify = (expiresOn?: string) => http.post(`/v1/admin/drivers/${d.driverId}/documents/INSURANCE`).set(admin).send({ status: 'VERIFIED', expiresOn });
      expect((await verify(istDay(-1)).expect(400)).body.message).toBe('That date has passed: reject the document instead');
      await verify('2026-02-30').expect(400);
      await verify(istDay(20)).expect(201);
      expect((await prisma.kycDocument.findUniqueOrThrow({ where })).expiresOn?.toISOString().slice(0, 10)).toBe(istDay(20));
      // Admin › Documents › Expiring soon lists it.
      const expiring = (await http.get(`/v1/admin/kyc?status=EXPIRING&q=${encodeURIComponent(d.plate)}`).set(admin).expect(200)).body;
      expect(expiring.items.map((x: { type: string }) => x.type)).toEqual(['INSURANCE']);

      const pushes = vi.spyOn(app.get(NotifierService), 'driverAccount');
      const scan = app.get(DocumentExpiryService);
      const mine = () => pushes.mock.calls.filter(([p]) => p.driverId === d.driverId).map(([p]) => p.title);
      try {
        await scan.scan(istAt(23)); // no reminders at night
        expect(mine()).toEqual([]);
        await scan.scan(istAt(10));
        await scan.scan(istAt(11)); // once only
        expect(mine()).toEqual(['Your insurance expires in 20 days']);
        // A new date (5 days) restarts the reminders: the 7-day one goes out.
        await verify(istDay(5)).expect(201);
        await scan.scan(istAt(10));
        expect(mine()).toEqual(['Your insurance expires in 20 days', 'Your insurance expires in 5 days']);
      } finally {
        pushes.mockRestore();
      }

      // Expired yesterday: rejected with the reason, the driver goes offline until the new policy is verified.
      await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(200);
      await prisma.kycDocument.update({ where, data: { expiresOn: new Date(`${istDay(-1)}T00:00:00Z`) } });
      await scan.scan(istAt(2));
      const doc = await prisma.kycDocument.findUniqueOrThrow({ where });
      expect(doc.status).toBe('REJECTED');
      expect(doc.rejectReason).toMatch(/^Expired on .+\. Please upload the renewed insurance$/);
      expect((await http.get('/v1/drivers/me').set(d.auth).expect(200)).body).toMatchObject({ status: 'REJECTED', isOnline: false });
      // The new upload starts without a date.
      await http.post('/v1/drivers/me/documents/INSURANCE').set(d.auth).attach('file', JPEG, { filename: 'ins.jpg', contentType: 'image/jpeg' }).expect(201);
      expect(await prisma.kycDocument.findUniqueOrThrow({ where })).toMatchObject({ status: 'UNDER_REVIEW', expiresOn: null, expiryNotifiedDays: null });
    });
  });

  it('serves the booking lead time in the public app config, and there is no daily selfie check', async () => {
    const res = await http.get('/v1/app-config').expect(200);
    expect(res.body).toMatchObject({ scheduledDispatchLeadMin: 30 });
    expect(res.body).not.toHaveProperty('dailySelfieCheckEnabled');
    const d = await approvedDriver();
    await http.post('/v1/drivers/me/selfie-check').set(d.auth).attach('file', JPEG, { filename: 's.jpg', contentType: 'image/jpeg' }).expect(404);
    await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(200);
  });

  describe('parcel and delivery photos', () => {
    const attach = (path: string, auth: Auth, type = 'image/jpeg') => http.post(path).set(auth).attach('file', JPEG, { filename: 'p.jpg', contentType: type });

    it('the sender adds a parcel photo before pickup; the driver and admins see it, a stranger does not', async () => {
      const sender = await login();
      const d = await approvedDriver();
      const tripId = await tripRow({ passengerId: sender.userId, driverId: d.driverId, status: 'DRIVER_ASSIGNED' });
      expect((await http.get(`/v1/trips/${tripId}`).set(sender.auth).expect(200)).body.parcelPhotoFile).toBeNull();
      expect((await attach(`/v1/trips/${tripId}/parcel-photo`, sender.auth).expect(200)).body).toEqual({ ok: true });

      const forSender = (await http.get(`/v1/trips/${tripId}`).set(sender.auth).expect(200)).body;
      expect(forSender.parcelPhotoFile).toMatch(/\.jpg$/);
      expect((await http.get(`/v1/trips/${tripId}`).set(d.auth).expect(200)).body.parcelPhotoFile).toBe(forSender.parcelPhotoFile);
      expect((await http.get(`/v1/admin/trips/${tripId}`).set(await adminAuth()).expect(200)).body.parcelPhotoFile).toBe(forSender.parcelPhotoFile);
      const img = await http.get(`/v1/trips/${tripId}/parcel-photo`).set(d.auth).expect(200);
      expect(img.headers['content-type']).toContain('image/jpeg');
      await http.get(`/v1/trips/${tripId}/parcel-photo`).set(sender.auth).expect(200);
      await http.get(`/v1/trips/${tripId}/parcel-photo`).set(await adminAuth()).expect(200);
      const stranger = await login();
      await http.get(`/v1/trips/${tripId}/parcel-photo`).set(stranger.auth).expect(404);
      await attach(`/v1/trips/${tripId}/parcel-photo`, stranger.auth).expect(404);
      // Only photos; only before pickup; only parcels.
      await attach(`/v1/trips/${tripId}/parcel-photo`, sender.auth, 'application/pdf').expect(400);
      await prisma.trip.update({ where: { id: tripId }, data: { status: 'PICKED_UP' } });
      await attach(`/v1/trips/${tripId}/parcel-photo`, sender.auth).expect(409);
      const ride = await tripRow({ passengerId: sender.userId, kind: 'RIDE', status: 'SEARCHING' });
      await attach(`/v1/trips/${ride}/parcel-photo`, sender.auth).expect(400);
    });

    it('the driver adds the delivery photo at the drop; the sender and admins see it', async () => {
      const sender = await login();
      const d = await approvedDriver();
      const other = await approvedDriver();
      const tripId = await tripRow({ passengerId: sender.userId, driverId: d.driverId, status: 'DRIVER_ARRIVED' });
      // Not before pickup, and not someone else's trip.
      await attach(`/v1/trips/${tripId}/delivery-photo`, d.auth).expect(409);
      await prisma.trip.update({ where: { id: tripId }, data: { status: 'PICKED_UP' } });
      await attach(`/v1/trips/${tripId}/delivery-photo`, other.auth).expect(404);
      await attach(`/v1/trips/${tripId}/delivery-photo`, sender.auth).expect(403);
      expect((await attach(`/v1/trips/${tripId}/delivery-photo`, d.auth).expect(200)).body).toEqual({ ok: true });
      // Delivered: still allowed (taken just after marking delivered).
      await prisma.trip.update({ where: { id: tripId }, data: { status: 'DELIVERED' } });
      await attach(`/v1/trips/${tripId}/delivery-photo`, d.auth).expect(200);

      const trip = (await http.get(`/v1/trips/${tripId}`).set(sender.auth).expect(200)).body;
      expect(trip.deliveryPhotoFile).toMatch(/\.jpg$/);
      await http.get(`/v1/trips/${tripId}/delivery-photo`).set(sender.auth).expect(200);
      await http.get(`/v1/trips/${tripId}/delivery-photo`).set(await adminAuth()).expect(200);
      await http.get(`/v1/trips/${tripId}/delivery-photo`).set(other.auth).expect(404);
      // Admins also open it through the file proxy (the panel's /files/:name).
      await http.get(`/v1/admin/files/${trip.deliveryPhotoFile as string}`).set(await adminAuth()).expect(200);
    });
  });

  it('registers phones of the staff app for admins only', async () => {
    const body = { token: `staff-app-${'x'.repeat(30)}`, app: 'ADMIN' };
    const rider = await login();
    const admin = await adminAuth();
    await http.post('/v1/me/devices').set(rider.auth).send(body).expect(403);
    await http.post('/v1/me/devices').set(admin).send(body).expect(204);
    expect(await prisma.deviceToken.findUnique({ where: { token: body.token }, select: { app: true } })).toEqual({ app: 'ADMIN' });
  });

  describe('support tickets', () => {
    it("names only the user's own trip, as rider or as its driver", async () => {
      const rider = await login();
      const d = await approvedDriver();
      const tripId = await tripRow({ passengerId: rider.userId, driverId: d.driverId, status: 'DELIVERED' });
      const body = { topic: 'Parcel issue', description: 'The box arrived wet' };
      expect((await http.post('/v1/tickets').set(rider.auth).send({ ...body, tripId }).expect(201)).body.tripId).toBe(tripId);
      await http.post('/v1/tickets').set(d.auth).send({ ...body, topic: 'Rider behaviour', tripId }).expect(201);
      const stranger = await login();
      expect((await http.post('/v1/tickets').set(stranger.auth).send({ ...body, tripId }).expect(400)).body.message).toBe('Choose one of your own trips');
      // An unknown id is a 400 too (it used to fail the foreign key with a 500).
      await http.post('/v1/tickets').set(rider.auth).send({ ...body, tripId: 'no-such-trip' }).expect(400);
    });

    it('takes one photo on the ticket; admins see it', async () => {
      const rider = await login();
      const ticket = (await http.post('/v1/tickets').set(rider.auth).send({ topic: 'Lost item', description: 'Left my bag in the cab' }).expect(201)).body;
      expect(ticket.attachmentFile).toBeNull();
      const attach = (auth: Auth, type = 'image/jpeg') => http.post(`/v1/tickets/${ticket.id as string}/attachment`).set(auth).attach('file', JPEG, { filename: 'p.jpg', contentType: type });
      const res = (await attach(rider.auth).expect(200)).body;
      expect(res).toMatchObject({ id: ticket.id, attachmentFile: expect.stringMatching(/\.jpg$/) });
      await attach(rider.auth, 'application/pdf').expect(400);
      await attach((await login()).auth).expect(404);
      const admin = await adminAuth();
      const listed = (await http.get('/v1/admin/tickets?pageSize=100').set(admin).expect(200)).body.items.find((t: { id: string }) => t.id === ticket.id);
      expect(listed.attachmentFile).toBe(res.attachmentFile);
      await http.get(`/v1/admin/files/${res.attachmentFile as string}`).set(admin).expect(200);
    });

    it("resolving with a message: the ticket keeps it as the reply and it is pushed to the user's app", async () => {
      const rider = await login();
      const ticket = (await http.post('/v1/tickets').set(rider.auth).send({ topic: 'App problem', description: 'Map is blank' }).expect(201)).body as { id: string };
      const admin = await adminAuth();
      const pushes = vi.spyOn(app.get(PushService), 'toUser');
      try {
        await http.patch(`/v1/admin/tickets/${ticket.id}`).set(admin).send({ status: 'IN_PROGRESS' }).expect(200);
        const resolved = (await http.patch(`/v1/admin/tickets/${ticket.id}`).set(admin).send({ status: 'RESOLVED', message: '  Update the app from Play, then try again  ' }).expect(200)).body;
        expect(resolved).toMatchObject({ status: 'RESOLVED', reply: 'Update the app from Play, then try again' });
        await vi.waitFor(() =>
          expect(pushes).toHaveBeenCalledWith(rider.userId, 'PASSENGER', expect.objectContaining({ title: 'Resolved: App problem', body: 'Update the app from Play, then try again' })),
        );
        expect(pushes.mock.calls.filter(([userId]) => userId === rider.userId)).toHaveLength(1);
        const mine = (await http.get('/v1/tickets').set(rider.auth).expect(200)).body as { id: string; reply: string | null }[];
        expect(mine.find((t) => t.id === ticket.id)?.reply).toBe('Update the app from Play, then try again');
        await http.patch(`/v1/admin/tickets/${ticket.id}`).set(admin).send({ status: 'RESOLVED', message: 'x'.repeat(1001) }).expect(400);
      } finally {
        pushes.mockRestore();
      }
    });
  });

  describe('account deletion (DELETE /me)', () => {
    const stored = () => app.get(FileStorageService).save({ originalname: 'x.jpg', mimetype: 'image/jpeg', size: JPEG.length, buffer: JPEG });
    const exists = (name: string) => app.get(FileStorageService).open(name).then(() => true, () => false);

    it("wipes a rider's personal details, keeps their trips, and frees the number for a new account", async () => {
      const rider = await login();
      await http.patch('/v1/me').set(rider.auth).send({ name: 'Meena K', email: 'meena@example.com' }).expect(200);
      await prisma.savedPlace.create({ data: { userId: rider.userId, label: 'Home', name: 'Home', address: '12 Race Course Rd', lat: 11, lng: 76.9 } });
      await prisma.emergencyContact.create({ data: { userId: rider.userId, name: 'Ravi', relation: 'Brother', phone: '+919876500000' } });
      await prisma.deviceToken.create({ data: { token: `tok-${rider.userId}`, userId: rider.userId, app: 'PASSENGER' } });
      const done = await tripRow({ passengerId: rider.userId, status: 'DELIVERED' });
      const photo = await stored();
      await prisma.trip.update({
        where: { id: done },
        data: { riderName: 'Amma', riderPhone: '+919876511111', parcelPhotoFile: photo, parcel: { category: 'documents', senderName: 'Meena', senderPhone: '+919876522222', receiverName: 'Raja', receiverPhone: '+919876533333', dropNote: 'Gate 2' } },
      });
      const later = await tripRow({ passengerId: rider.userId, status: 'SCHEDULED' });
      const ticket = (await http.post('/v1/tickets').set(rider.auth).send({ topic: 'Parcel issue', description: 'Box was wet', tripId: done }).expect(201)).body;
      await http.post(`/v1/tickets/${ticket.id as string}/attachment`).set(rider.auth).attach('file', JPEG, { filename: 'p.jpg', contentType: 'image/jpeg' }).expect(200);
      const ticketPhoto = (await prisma.supportTicket.findUniqueOrThrow({ where: { id: ticket.id } })).attachmentFile!;

      await http.delete('/v1/me').set(rider.auth).expect(204);

      // Signed out everywhere at once (401, so the apps drop the session).
      expect((await http.get('/v1/me').set(rider.auth).expect(401)).body.code).toBe('ACCOUNT_BLOCKED');
      expect(await redis.get(accessKey(rider.userId))).toBeNull();
      // The retained row cannot be unblocked or edited, and losing Redis state cannot restore its old token.
      await http.patch(`/v1/admin/users/${rider.userId}`).set(await adminAuth()).send({ isBlocked: false }).expect(404);
      await redis.del(blockedFlagKey(rider.userId), accessKey(rider.userId));
      await http.get('/v1/me').set(rider.auth).expect(401);
      const user = await prisma.user.findUniqueOrThrow({ where: { id: rider.userId } });
      expect(user).toMatchObject({ name: null, email: null, gender: null, phone: `deleted:${rider.userId}`, identityStatus: 'NOT_STARTED' });
      expect(user.deletedAt).not.toBeNull();
      for (const count of [
        prisma.savedPlace.count({ where: { userId: rider.userId } }),
        prisma.emergencyContact.count({ where: { userId: rider.userId } }),
        prisma.deviceToken.count({ where: { userId: rider.userId } }),
      ]) expect(await count).toBe(0);
      // Trips stay for the records, without the personal details; the one booked for later is cancelled.
      const kept = await prisma.trip.findUniqueOrThrow({ where: { id: done } });
      expect(kept).toMatchObject({ passengerId: rider.userId, riderName: null, riderPhone: null, parcelPhotoFile: null, parcel: { category: 'documents' } });
      expect(kept.parcel).not.toHaveProperty('senderPhone');
      expect(kept.parcel).not.toHaveProperty('receiverName');
      expect((await prisma.trip.findUniqueOrThrow({ where: { id: later } })).status).toBe('CANCELLED');
      expect((await prisma.supportTicket.findUniqueOrThrow({ where: { id: ticket.id } })).attachmentFile).toBeNull();
      expect(await exists(photo)).toBe(false);
      expect(await exists(ticketPhoto)).toBe(false);
      const audit = await prisma.auditLog.findFirst({ where: { entity: 'users', entityId: rider.userId, action: 'DELETE /v1/me' } });
      expect(audit).not.toBeNull();

      // The number signs up again as a fresh account.
      const again = await login(rider.phone);
      expect(again.userId).not.toBe(rider.userId);
      expect(again.isNewUser).toBe(true);
    });

    it('waits for an unfinished trip', async () => {
      const rider = await login();
      await tripRow({ passengerId: rider.userId, kind: 'RIDE', status: 'SEARCHING' });
      expect((await http.delete('/v1/me').set(rider.auth).expect(409)).body.message).toMatch(/current trip/);
      const d = await approvedDriver();
      await tripRow({ passengerId: rider.userId, driverId: d.driverId, status: 'PICKED_UP' });
      await http.delete('/v1/me').set(d.auth).expect(409);
    });

    it('takes a driver offline, rejects them and deletes their documents and photos; the plate is free again', async () => {
      const d = await approvedDriver();
      const [rc, photo] = [await stored(), await stored()];
      await prisma.kycDocument.update({ where: { driverId_type: { driverId: d.driverId, type: 'VEHICLE_RC' } }, data: { status: 'VERIFIED', fileUrl: rc } });
      await prisma.driver.update({ where: { id: d.driverId }, data: { pendingPhotoFile: photo, bookingPrefs: { maxPickupKm: 3 } } });
      await http.patch('/v1/drivers/me').set(d.auth).send({ dateOfBirth: '1990-05-20' }).expect(200);
      await http.post('/v1/drivers/me/online').set(d.auth).send(AT).expect(200);

      await http.delete('/v1/me').set(d.auth).expect(204);

      const driver = await prisma.driver.findUniqueOrThrow({ where: { id: d.driverId } });
      expect(driver).toMatchObject({ status: 'REJECTED', isOnline: false, upiId: '', photoFile: null, pendingPhotoFile: null, bookingPrefs: null, vehicleId: null });
      expect((await prisma.user.findUniqueOrThrow({ where: { id: d.userId } })).dateOfBirth).toBeNull();
      expect(driver.plate).not.toBe(d.plate);
      expect(await prisma.kycDocument.count({ where: { driverId: d.driverId, fileUrl: { not: null } } })).toBe(0);
      expect(await exists(rc)).toBe(false);
      expect(await exists(photo)).toBe(false);
      expect(await redis.get(`driver:cell:${d.driverId}`)).toBeNull();
      // The same vehicle can be registered again.
      const { auth } = await login();
      await http.post('/v1/drivers').set(auth).send(registration(d.plate)).expect(201);
    });

    it('an admin deletes an account from the panel (audited), never their own', async () => {
      const admin = await adminAuth();
      const rider = await login();
      const me = (await http.get('/v1/me').set(admin).expect(200)).body as { id: string };
      await http.get('/v1/drivers/nearby').query({ lat: 11.0168, lng: 76.9558 }).set(rider.auth).expect(200);
      expect(await redis.get(riderLastPinKey(rider.userId))).not.toBeNull();
      // The Live map shows where and when the rider's app map was last open.
      const liveRiders = async () => (await http.get('/v1/admin/live/riders').query({ minutes: 5 }).set(admin).expect(200)).body as { userId: string; lat: number; at: string }[];
      expect((await liveRiders()).find((r) => r.userId === rider.userId)).toMatchObject({ lat: 11.0168, at: expect.any(String) });
      await http.delete(`/v1/admin/users/${me.id}`).set(admin).expect(400);
      await http.delete(`/v1/admin/users/${rider.userId}`).set(admin).expect(204);
      // Where the rider app last placed them goes with the account.
      expect(await redis.get(riderLastPinKey(rider.userId))).toBeNull();
      expect((await liveRiders()).map((r) => r.userId)).not.toContain(rider.userId);
      await http.delete(`/v1/admin/users/${rider.userId}`).set(admin).expect(404);
      await http.get('/v1/me').set(rider.auth).expect(401);
      const history = (await http.get(`/v1/admin/users/${rider.userId}/activity`).set(admin).expect(200)).body as { summary: string }[];
      expect(history.map((h) => h.summary)).toContain('Account deleted by an admin');
    });
  });
});
