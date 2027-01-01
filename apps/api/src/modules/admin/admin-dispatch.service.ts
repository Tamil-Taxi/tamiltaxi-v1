import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../core/prisma/prisma.service.js';
import { RedisService } from '../../core/redis/redis.service.js';
import { DriverStatus, TripStatus, type VehicleKind } from '../../generated/prisma/enums.js';
import { driverLastFixKey, type LastLocation, parseLastLocation } from '../drivers/last-location.js';
import { TripDriversService } from '../drivers/trip-drivers.service.js';
import { driverKindsFor } from '../drivers/vehicle-match.js';
import { haversineMeters } from '../fares/fare-engine.js';
import { SettingsService } from '../settings/settings.service.js';
import { DispatchService } from '../trips/dispatch.service.js';
import { assignRefusal, handOfferCheck, type NearbyDriverState } from '../trips/hand-offer.js';
import { TripsService } from '../trips/trips.service.js';
import { dispatchLogView, type DispatchLogView } from './dispatch-log-view.js';
import { type DriverRequestsPage, REQUEST_SHOWS, type RequestPeriod, requestSelect, type RequestShow, requestsSince, requestsWhere, requestView } from './driver-requests.js';

/** Most drivers the "Drivers near the pickup" list shows. */
const NEARBY_MAX = 20;
/** An offline driver is listed when their last fix is this recent (and inside the search radius). */
const OFFLINE_FIX_MS = 24 * 3_600_000;

/** GET /admin/trips/:id/nearby-drivers item, nearest first. */
export interface NearbyDriverView {
  readonly id: string;
  readonly name: string | null;
  readonly phone: string;
  readonly plate: string;
  readonly vehicleKind: VehicleKind;
  /** Straight line from their last fix to the pickup, 0.1 km. */
  readonly distanceKm: number;
  /** When that fix came (ISO); null when unknown. */
  readonly lastFixAt: string | null;
  readonly state: NearbyDriverState;
  /** Staff may send them the trip now ("Offer this ride"); else [reason] says why not. */
  readonly canOffer: boolean;
  readonly reason: string | null;
  /** Staff may give them the trip outright ("Assign"), also while they are offline. */
  readonly canAssign: boolean;
}

/**
 * The admin trip page's dispatch cards: "Who got this ride" (the dispatch log) and, while a trip searches, the drivers
 * near its pickup with "Offer this ride" (DispatchService.offerByHand).
 */
@Injectable()
export class AdminDispatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly settings: SettingsService,
    private readonly dispatch: DispatchService,
    private readonly trips: TripsService,
    private readonly tripDrivers: TripDriversService,
  ) {}

  /** The driver page's "Ride requests": what the driver was sent in [period], newest first, with a count per result. */
  async driverRequests(driverId: string, q: { period?: RequestPeriod; show?: RequestShow; page?: number; pageSize?: number }): Promise<DriverRequestsPage> {
    const { period = 'month', show = 'all', page = 1, pageSize = 20 } = q;
    const since = requestsSince(period, new Date());
    const [rows, counts] = await Promise.all([
      this.prisma.tripOffer.findMany({
        where: requestsWhere(driverId, show, since),
        orderBy: [{ offeredAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: requestSelect(driverId),
      }),
      Promise.all(REQUEST_SHOWS.map((s) => this.prisma.tripOffer.count({ where: requestsWhere(driverId, s, since) }))),
    ]);
    const byShow = Object.fromEntries(REQUEST_SHOWS.map((s, i) => [s, counts[i]])) as Record<RequestShow, number>;
    return { items: rows.map((r) => requestView(driverId, r)), total: byShow[show], page, pageSize, counts: byShow };
  }

  async log(tripId: string): Promise<DispatchLogView> {
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId }, select: { searchFrom: true, status: true } });
    if (!trip) throw new NotFoundException('Trip not found');
    const [searches, offers] = await Promise.all([
      this.prisma.tripSearch.findMany({ where: { tripId }, orderBy: { at: 'asc' } }),
      this.prisma.tripOffer.findMany({
        where: { tripId },
        orderBy: { offeredAt: 'asc' },
        include: { driver: { select: { id: true, plate: true, vehicleKind: true, user: { select: { name: true, phone: true } } } } },
      }),
    ]);
    const adminIds = [...new Set(offers.flatMap((o) => (o.byId ? [o.byId] : [])))];
    const admins = adminIds.length ? await this.prisma.user.findMany({ where: { id: { in: adminIds } }, select: { id: true, name: true } }) : [];
    return dispatchLogView({ searchFrom: trip.searchFrom, isSearching: trip.status === TripStatus.SEARCHING, searches, offers, admins });
  }

  /**
   * Up to [NEARBY_MAX] drivers of the trip's vehicles (booked and added) within `maxSearchRadiusKm` of the pickup,
   * nearest first: online and free ones as dispatch finds them ([TripDriversService.nearby]), plus approved ones on a
   * trip or offline whose last fix (`driver:lastfix`) is inside the radius and less than a day old. Only for a trip
   * that is searching or scheduled (others: an empty list); a scheduled trip can't be offered until its search starts.
   */
  async nearbyDrivers(tripId: string): Promise<NearbyDriverView[]> {
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip) throw new NotFoundException('Trip not found');
    if (trip.status !== TripStatus.SEARCHING && trip.status !== TripStatus.SCHEDULED) return [];
    const s = await this.settings.all();
    const radiusKm = Math.max(s.searchRadiusKm, s.maxSearchRadiusKm);
    const pickup = { lat: trip.pickupLat, lng: trip.pickupLng };
    const kinds = [trip.vehicleKind, ...trip.alsoKinds.filter((k) => k !== trip.vehicleKind)];
    const km = new Map<string, number>();
    const near = (id: string, d: number) => km.set(id, Math.min(d, km.get(id) ?? Infinity));
    for (const d of (await Promise.all(kinds.map((kind) => this.tripDrivers.nearby({ kind, ...pickup, radiusKm, limit: NEARBY_MAX })))).flat()) near(d.driverId, d.distanceKm);

    const approved = await this.prisma.driver.findMany({
      where: { status: DriverStatus.APPROVED, vehicleKind: { in: [...new Set(kinds.flatMap(driverKindsFor))] } },
      select: { id: true },
    });
    const ids = approved.map((d) => d.id);
    const [fixes, alive, busy] = ids.length
      ? await Promise.all([
          this.redis.mget(...ids.map(driverLastFixKey)),
          this.redis.mget(...ids.map((id) => `driver:alive:${id}`)),
          this.redis.mget(...ids.map((id) => `driver:busy:${id}`)),
        ])
      : [[], [], []];
    const lastFix = new Map<string, LastLocation>();
    const now = Date.now();
    ids.forEach((id, i) => {
      const fix = parseLastLocation(fixes[i]);
      if (!fix) return;
      lastFix.set(id, fix);
      // Online and free but not found above (e.g. parcels switched off): dispatch can't give them this trip either.
      if (km.has(id) || (alive[i] !== null && busy[i] === null)) return;
      if (now - Date.parse(fix.at) > OFFLINE_FIX_MS) return;
      const d = haversineMeters(fix, pickup) / 1000;
      if (d <= radiusKm) near(id, d);
    });

    const nearest = [...km.entries()].sort((a, b) => a[1] - b[1]).slice(0, NEARBY_MAX).map(([id]) => id);
    const [facts, drivers] = await Promise.all([
      this.dispatch.handOfferFacts(trip, nearest, s),
      this.prisma.driver.findMany({ where: { id: { in: nearest } }, select: { id: true, plate: true, vehicleKind: true, user: { select: { name: true, phone: true } } } }),
    ]);
    const byId = new Map(drivers.map((d) => [d.id, d]));
    const isScheduled = trip.status === TripStatus.SCHEDULED;
    return nearest.flatMap((id) => {
      const f = facts.get(id);
      const d = byId.get(id);
      if (!f || !d) return [];
      const check = handOfferCheck(f);
      return [
        {
          id,
          name: d.user.name,
          phone: d.user.phone,
          plate: d.plate,
          vehicleKind: d.vehicleKind,
          distanceKm: Math.round(km.get(id)! * 10) / 10,
          lastFixAt: lastFix.get(id)?.at ?? null,
          state: check.state,
          canOffer: check.canOffer && !isScheduled,
          reason: isScheduled && check.canOffer ? 'Offers start when the search starts' : check.reason,
          canAssign: assignRefusal(f, !isScheduled) === null,
        },
      ];
    });
  }

  /** Sends the searching trip to [driverId] by hand ([DispatchService.offerByHand]). */
  async offer(tripId: string, driverId: string, adminId: string): Promise<{ driverId: string; expiresInSeconds: number }> {
    const { expiresInSeconds } = await this.dispatch.offerByHand(tripId, driverId, adminId);
    return { driverId, expiresInSeconds };
  }

  /** Gives the trip to [driverId], agreed by phone: now when it is searching, at its time when booked for later. */
  assign(tripId: string, driverId: string, adminId: string): Promise<{ status: TripStatus }> {
    return this.trips.assignByHand(tripId, driverId, adminId);
  }

  unassign(tripId: string): Promise<void> {
    return this.trips.unassign(tripId);
  }
}
