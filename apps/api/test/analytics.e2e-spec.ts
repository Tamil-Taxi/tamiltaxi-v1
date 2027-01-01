// End-to-end Admin › Analytics: new users per app, the steps new people take, and trips per hour and day. Same set-up as
// app.e2e-spec.ts; the test database keeps earlier runs' rows, so totals are compared before and after.
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/core/prisma/prisma.service.js';
import { RedisService } from '../src/core/redis/redis.service.js';
import type { Analytics } from '../src/modules/admin/admin-analytics.service.js';
import { istDateOf } from '../src/modules/automations/reminders.js';
import { cellAt } from '../src/modules/geo/h3.util.js';
import { ADMIN_PHONE, ownerLogin, panelLogin } from './admin-auth.js';

type Auth = { Authorization: string };
const DAY_MS = 86_400_000;

function phone(): string {
  return `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;
}

describe('Tamil Taxi admin analytics (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let http: ReturnType<typeof request>;
  let owner: Auth;

  beforeAll(async () => {
    process.env.OTP_DEV_MODE = 'true';
    process.env.ADMIN_PHONES = ADMIN_PHONE;
    process.env.GOOGLE_MAPS_API_KEY = '';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1', { exclude: ['health', 'health/ready'] });
    await app.init();
    prisma = app.get(PrismaService);
    const redis = app.get(RedisService);
    const keys = [...(await redis.keys('otp:*')), ...(await redis.keys('rl:*'))];
    if (keys.length) await redis.del(...keys);
    http = request(app.getHttpServer());
    owner = await ownerLogin(http, prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  async function signIn(p: string, appName?: 'passenger' | 'driver'): Promise<string> {
    await http.post('/v1/auth/otp').send({ phone: p }).expect(200);
    return (await http.post('/v1/auth/verify').send({ phone: p, code: '123456', app: appName }).expect(200)).body.user.id as string;
  }
  /** The last 7 IST days, today included; with no dates, today by the hour. */
  const week = (): string => `?from=${istDateOf(new Date(Date.now() - 6 * DAY_MS))}&to=${istDateOf(new Date())}`;
  const overview = async (query = week()): Promise<Analytics> => (await http.get(`/v1/admin/analytics${query}`).set(owner).expect(200)).body as Analytics;

  it('counts new users per app, today by the hour', async () => {
    const [before, beforeToday] = [await overview(), await overview('')];
    const p = phone();
    await signIn(p, 'driver');
    await signIn(p, 'driver');
    // An older app names no app: without a driver profile that is the rider app. New there, though not to Tamil Taxi.
    await signIn(p);
    const [after, today] = [await overview(), await overview('')];

    expect(after.users.driver.new.now - before.users.driver.new.now).toBe(1);
    expect(after.users.driver.total - before.users.driver.total).toBe(1);
    expect(after.users.driver.totalAtStart).toBe(before.users.driver.totalAtStart);
    expect(after.users.rider.new.now - before.users.rider.new.now).toBe(1);
    expect(after.users.rider.total - after.users.rider.totalAtStart).toBe(after.users.rider.new.now);
    expect([after.days, after.unit, after.buckets.length]).toEqual([7, 'day', 7]);
    expect(after.buckets[6]!.newDrivers - before.buckets[6]!.newDrivers).toBe(1);

    expect([today.days, today.unit]).toEqual([1, 'hour']);
    expect(today.buckets.length).toBe(Math.ceil((new Date(today.to).getTime() - new Date(today.from).getTime()) / 3_600_000));
    expect(today.users.rider.new.now - beforeToday.users.rider.new.now).toBe(1);
    const newRiders = (a: Analytics) => a.buckets.reduce((sum, b) => sum + b.newRiders, 0);
    expect(newRiders(today)).toBe(today.users.rider.new.now);
    expect(newRiders(today) - newRiders(beforeToday)).toBe(1);
  });

  it('counts how far new people get, and trips on their day in India', async () => {
    const before = await overview();
    const [rider, idle] = [await signIn(phone(), 'passenger'), await signIn(phone(), 'passenger')];
    const driverUser = await signIn(phone(), 'driver');
    await prisma.user.update({ where: { id: rider }, data: { name: 'Meena' } });
    const driver = await prisma.driver.create({
      data: {
        userId: driverUser,
        vehicleKind: 'AUTO',
        vehicleModel: 'Bajaj RE',
        plate: `E2E ${driverUser}`,
        upiId: '',
        status: 'PENDING',
        documents: { create: (['VEHICLE_RC', 'INSURANCE', 'DRIVING_LICENCE', 'AADHAAR'] as const).map((type) => ({ type, status: 'UNDER_REVIEW' as const })) },
      },
    });
    const trip = (createdAt: Date, data: Record<string, unknown>) =>
      prisma.trip.create({
        data: {
          kind: 'RIDE',
          passengerId: rider,
          vehicleKind: 'AUTO',
          pickupName: 'A',
          pickupAddr: '',
          pickupLat: 11.0183,
          pickupLng: 76.9725,
          pickupCell: cellAt(11.0183, 76.9725, 8),
          dropName: 'B',
          dropAddr: '',
          dropLat: 11.009,
          dropLng: 76.96,
          distanceKm: 4,
          durationMin: 12,
          fare: {},
          fareTotal: 110,
          otp: '1234',
          createdAt,
          searchFrom: createdAt,
          ...data,
        } as never,
      });
    // 00:10 IST on the last but one day: still the day before in UTC.
    const midnight = new Date(new Date(before.from).getTime() + 5 * DAY_MS);
    const early = new Date(midnight.getTime() + 10 * 60_000);
    const trips = [
      await trip(early, { status: 'NO_DRIVERS', cancelledBy: 'SYSTEM', cancelCode: 'NO_DRIVERS', cancelledAt: early }),
      await trip(early, { status: 'CANCELLED', cancelledBy: 'PASSENGER', cancelCode: 'DRIVER_TOO_FAR', assignedAt: early, cancelledAt: early }),
      await trip(early, { status: 'COMPLETED', driverId: driver.id, assignedAt: early }),
      // An old cancel without its time.
      await trip(early, { status: 'CANCELLED', cancelledBy: 'PASSENGER' }),
      // Picked up far from every city.
      await trip(early, { status: 'CANCELLED', cancelledBy: 'DRIVER', cancelCode: 'PASSENGER_NO_SHOW', assignedAt: early, cancelledAt: early, pickupCell: cellAt(28.6, 77.2, 8) }),
      // Still booked for later: not counted yet.
      await trip(early, { status: 'SCHEDULED' }),
      // 10 days ago: in the 7 days before these.
      await trip(new Date(Date.now() - 10 * DAY_MS), { status: 'COMPLETED', driverId: driver.id }),
    ];
    try {
      const after = await overview();
      const stepped = (key: 'riderSteps' | 'driverSteps') =>
        Object.fromEntries(Object.entries(after[key]).map(([k, v]) => [k, v - (before[key] as Record<string, number>)[k]!]));
      expect(stepped('riderSteps')).toEqual({ signedIn: 2, named: 1, booked: 1, completed: 1, repeated: 1 });
      // Their trips say they were approved, whatever the status says now.
      expect(stepped('driverSteps')).toEqual({ signedIn: 1, registered: 1, documents: 1, approved: 1, completed: 1 });

      const day = [before.buckets[5]!, after.buckets[5]!];
      const added = (key: 'booked' | 'completed' | 'cancelled' | 'missed' | 'fares' | 'activeRiders' | 'activeDrivers') => day[1]![key] - day[0]![key];
      expect([added('booked'), added('completed'), added('cancelled'), added('missed'), added('fares')]).toEqual([5, 1, 3, 1, 110]);
      expect([added('activeRiders'), added('activeDrivers')]).toEqual([1, 1]);
      expect(after.trips.booked.now - before.trips.booked.now).toBe(5);
      expect(after.trips.fares.before - before.trips.fares.before).toBe(110);

      // The same trips by city, on the same day; the cities add up to all trips.
      const inCity = (a: Analytics, id: string | null) => {
        const c = a.cities.find((x) => x.id === id);
        return [c, c?.buckets[5]].map((x) => (['booked', 'completed', 'cancelled', 'byRider', 'byDriver', 'missed', 'fares'] as const).map((k) => x?.[k] ?? 0));
      };
      const addedIn = (id: string | null) => inCity(after, id).map((row, i) => row.map((v, k) => v - inCity(before, id)[i]![k]!));
      expect(addedIn('coimbatore')).toEqual([[4, 1, 2, 2, 0, 1, 110], [4, 1, 2, 2, 0, 1, 110]]);
      expect(addedIn(null)).toEqual([[1, 0, 1, 0, 1, 0, 0], [1, 0, 1, 0, 1, 0, 0]]);
      expect(after.cities.reduce((sum, c) => sum + c.booked, 0)).toBe(after.trips.booked.now);

      // A deleted account leaves the steps and the users.
      await prisma.user.update({ where: { id: idle }, data: { deletedAt: new Date() } });
      const deleted = await overview();
      expect(deleted.riderSteps.signedIn).toBe(after.riderSteps.signedIn - 1);
      expect(deleted.users.rider.total).toBe(after.users.rider.total - 1);
      expect(deleted.users.rider.new.now).toBe(after.users.rider.new.now - 1);
    } finally {
      await prisma.trip.deleteMany({ where: { id: { in: trips.map((t) => t.id) } } });
    }
  });

  it('is for owners and staff whose role has analytics', async () => {
    const tag = Date.now();
    const role = (await http.post('/v1/admin/team/roles').set(owner).send({ name: `Reports ${tag}`, permissions: ['trips.view'] }).expect(201)).body as { id: string };
    const email = `reports-${tag}@example.com`;
    await http.post('/v1/admin/team/staff').set(owner).send({ phone: phone(), name: 'Ravi', email, password: 'ravi first pw', level: 'SUPPORT', roleId: role.id }).expect(201);
    const staff = await panelLogin(http, email, 'ravi first pw');
    await http.get('/v1/admin/analytics').set(staff).expect(403);
    await http.patch(`/v1/admin/team/roles/${role.id}`).set(owner).send({ permissions: ['analytics'] }).expect(200);
    await http.get('/v1/admin/analytics').set(staff).expect(200);
    for (const query of ['?from=15-12-2026', '?from=2026-12-10&to=2026-12-01', '?from=2020-01-01&to=2026-12-01', '?from=2099-01-01']) {
      await http.get(`/v1/admin/analytics${query}`).set(owner).expect(400);
    }
  });
});
