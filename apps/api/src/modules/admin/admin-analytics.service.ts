import { BadRequestException, Injectable } from '@nestjs/common';
import { cellToParent } from 'h3-js';

import { PrismaService } from '../../core/prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AppKind } from '../../generated/prisma/enums.js';
import { istDateOf, istDayStart } from '../automations/reminders.js';
import { atMostResolution } from '../geo/h3.util.js';
import { UPLOAD_DOCS } from '../kyc/driver-approval.js';
import { MISSED_SQL } from './admin-missed.service.js';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const IST_MS = 19_800_000;
/** The H3 resolution of Trip.pickupCell. */
const TRIP_RES = 8;

/** The longest period: a year, leap day included. */
export const MAX_PERIOD_DAYS = 366;

/** A total and the same total for the time before it (as many days, up to the same time of day). */
export interface Compared {
  readonly now: number;
  readonly before: number;
}

/** One app's users: people who have signed in to it, deleted accounts left out. */
export interface AppGrowth {
  /** First signed in to the app in the period. */
  readonly new: Compared;
  /** Users when the period ends (now, for a period up to today). */
  readonly total: number;
  /** Users when it started. */
  readonly totalAtStart: number;
}

/** One hour (a one-day period) or one IST day. */
export interface AnalyticsBucket {
  readonly start: string;
  readonly newRiders: number;
  readonly newDrivers: number;
  readonly booked: number;
  readonly completed: number;
  /** Cancelled, apart from the missed ones. */
  readonly cancelled: number;
  /** No driver found, or the rider gave up while searching (admin-missed.service.ts). */
  readonly missed: number;
  readonly fares: number;
  readonly activeRiders: number;
  readonly activeDrivers: number;
}

/** Trips picked up in one city. */
export interface CityTripCounts {
  readonly booked: number;
  readonly completed: number;
  /** Cancelled, apart from the missed ones; [byRider] and [byDriver] are part of it. */
  readonly cancelled: number;
  readonly byRider: number;
  readonly byDriver: number;
  readonly missed: number;
  readonly fares: number;
  readonly activeRiders: number;
  readonly activeDrivers: number;
}

export interface CityTrips extends CityTripCounts {
  /** Null for pickups outside every city's service area. */
  readonly id: string | null;
  readonly name: string | null;
  /** The same hours or days as Analytics.buckets. */
  readonly buckets: (CityTripCounts & { readonly start: string })[];
}

export interface Analytics {
  /** Midnight IST of the first day. */
  readonly from: string;
  /** Where the period ends: midnight after its last day, or now. */
  readonly to: string;
  /** Days in the period. */
  readonly days: number;
  /** One day goes by the hour, longer periods by the day. */
  readonly unit: 'hour' | 'day';
  /** The time compared with: as many days before, up to the same time of day. */
  readonly beforeFrom: string;
  readonly beforeTo: string;
  readonly users: { readonly rider: AppGrowth; readonly driver: AppGrowth };
  readonly trips: {
    readonly booked: Compared;
    readonly completed: Compared;
    readonly missed: Compared;
    /** Fares of completed trips, all of it the drivers'. */
    readonly fares: Compared;
    /** Riders who booked. */
    readonly activeRiders: Compared;
    /** Drivers who completed a trip. */
    readonly activeDrivers: Compared;
  };
  /** How far the people who first signed in to the rider app in the period have got; each step is part of the one before. */
  readonly riderSteps: { readonly signedIn: number; readonly named: number; readonly booked: number; readonly completed: number; readonly repeated: number };
  /** The same for the driver app. */
  readonly driverSteps: { readonly signedIn: number; readonly registered: number; readonly documents: number; readonly approved: number; readonly completed: number };
  /** Oldest first, every hour or day of the period so far. */
  readonly buckets: AnalyticsBucket[];
  /** Trips by the city of the pickup, most booked first: every active city, and others with trips in the period. */
  readonly cities: CityTrips[];
}

/** A period as instants: [start, end). */
export interface Period {
  readonly start: Date;
  readonly end: Date;
  readonly days: number;
  readonly unit: 'hour' | 'day';
}

type Count = bigint | number | null;
type Counts<K extends string> = Record<K, Count>;

const n = (v: Count | undefined): number => Number(v ?? 0);

/** Cancelled but not missed. IS NOT TRUE, not NOT: a trip without a cancel time is neither true nor false as a miss. */
const CANCELLED_SQL = Prisma.sql`(status = 'CANCELLED' AND ${MISSED_SQL} IS NOT TRUE)`;
const DONE_SQL = Prisma.sql`status IN ('COMPLETED', 'DELIVERED')`;
/** No earlier sign-in to the same app: theirs is the first. */
const IS_FIRST_SQL = Prisma.sql`NOT EXISTS (SELECT 1 FROM "SignIn" e WHERE e."userId" = s."userId" AND e.app = s.app AND e.at < s.at)`;

/**
 * [from]–[to] (IST dates like 2026-12-15, both days included; default today) as instants, ending at [now] at the
 * latest. 400 for a date that isn't one, from after to, a start in the future or more than a year.
 */
export function periodOf(from: string | undefined, to: string | undefined, now: Date): Period {
  const first = istMidnight(from ?? to ?? istDateOf(now));
  const last = istMidnight(to ?? istDateOf(now));
  if (!first || !last) throw new BadRequestException('from and to are dates like 2026-12-15');
  if (first.getTime() > last.getTime()) throw new BadRequestException('from is after to');
  if (first.getTime() > now.getTime()) throw new BadRequestException('from is in the future');
  const lastDay = Math.min(last.getTime(), istDayStart(now).getTime());
  const days = Math.round((lastDay - first.getTime()) / DAY_MS) + 1;
  if (days > MAX_PERIOD_DAYS) throw new BadRequestException(`A period is at most ${MAX_PERIOD_DAYS} days`);
  return { start: first, end: new Date(Math.min(lastDay + DAY_MS, now.getTime())), days, unit: days === 1 ? 'hour' : 'day' };
}

/** Midnight IST of a date like 2026-12-15; null when it isn't a real day. */
function istMidnight(date: string): Date | null {
  const at = new Date(`${date}T00:00:00+05:30`);
  return Number.isNaN(at.getTime()) || istDateOf(at) !== date ? null : at;
}

/** The IST hour ("2026-12-15 09") or day ("2026-12-15") of an instant, as bucketSql() writes it. */
function bucketOf(at: Date, unit: Period['unit']): string {
  return new Date(at.getTime() + IST_MS).toISOString().slice(0, unit === 'hour' ? 13 : 10).replace('T', ' ');
}

/** The same for a UTC timestamp column. */
function bucketSql(column: Prisma.Sql, unit: Period['unit']): Prisma.Sql {
  return Prisma.sql`to_char(${column} AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata', ${unit === 'hour' ? 'YYYY-MM-DD HH24' : 'YYYY-MM-DD'})`;
}

/** The city whose service area holds each pickup cell (res 8), the first of [cities] where areas meet; others are left out. */
export function citiesOfCells(cells: readonly string[], cities: readonly { id: string; h3Resolution: number; serviceCells: readonly string[] }[]): Map<string, string> {
  const areas = cities.map((c) => {
    const res = Math.min(c.h3Resolution, TRIP_RES);
    return { id: c.id, res, cells: new Set(atMostResolution(c.serviceCells, res)) };
  });
  const found = new Map<string, string>();
  for (const cell of cells) {
    const area = areas.find((a) => a.cells.has(a.res < TRIP_RES ? cellToParent(cell, a.res) : cell));
    if (area) found.set(cell, area.id);
  }
  return found;
}

/** Each person's first sign-in to each app before [end], deleted accounts left out. */
function firstsSql(end: Date): Prisma.Sql {
  return Prisma.sql`SELECT s.app, MIN(s.at) AS at FROM "SignIn" s JOIN "User" u ON u.id = s."userId" AND u."deletedAt" IS NULL
    WHERE s.at < ${end} GROUP BY s.app, s."userId"`;
}

/** Analytics over a period: how many new people the apps got, how far they get, and trips. */
@Injectable()
export class AdminAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(from: string | undefined, to: string | undefined, now = new Date()): Promise<Analytics> {
    const { start, end, days, unit } = periodOf(from, to, now);
    // As many days before, so today so far is compared with yesterday up to the same time.
    const beforeFrom = new Date(start.getTime() - days * DAY_MS);
    const beforeTo = new Date(end.getTime() - days * DAY_MS);
    const [userTotals, userBuckets, tripBuckets, tripTotals, riderSteps, driverSteps, cityTrips] = await Promise.all([
      this.prisma.$queryRaw<({ app: AppKind } & Counts<'total' | 'atstart' | 'new' | 'newbefore'>)[]>`
        SELECT app::text AS app, COUNT(*) AS total, COUNT(*) FILTER (WHERE at < ${start}) AS atstart,
          COUNT(*) FILTER (WHERE at >= ${start}) AS new, COUNT(*) FILTER (WHERE at >= ${beforeFrom} AND at < ${beforeTo}) AS newbefore
        FROM (${firstsSql(end)}) f GROUP BY 1`,
      this.prisma.$queryRaw<({ app: AppKind; bucket: string } & Counts<'new'>)[]>`
        SELECT app::text AS app, ${bucketSql(Prisma.sql`at`, unit)} AS bucket, COUNT(*) AS new
        FROM (${firstsSql(end)}) f WHERE at >= ${start} GROUP BY 1, 2`,
      this.prisma.$queryRaw<({ bucket: string } & Counts<'booked' | 'completed' | 'cancelled' | 'missed' | 'fares' | 'riders' | 'drivers'>)[]>`
        SELECT ${bucketSql(Prisma.sql`"createdAt"`, unit)} AS bucket, COUNT(*) AS booked,
          COUNT(*) FILTER (WHERE ${DONE_SQL}) AS completed,
          COUNT(*) FILTER (WHERE ${CANCELLED_SQL}) AS cancelled,
          COUNT(*) FILTER (WHERE ${MISSED_SQL}) AS missed,
          SUM("fareTotal") FILTER (WHERE ${DONE_SQL}) AS fares,
          COUNT(DISTINCT "passengerId") AS riders,
          COUNT(DISTINCT "driverId") FILTER (WHERE ${DONE_SQL}) AS drivers
        FROM "Trip" WHERE "createdAt" >= ${start} AND "createdAt" < ${end} AND status <> 'SCHEDULED' GROUP BY 1`,
      this.prisma.$queryRaw<({ isnow: boolean } & Counts<'booked' | 'completed' | 'missed' | 'fares' | 'riders' | 'drivers'>)[]>`
        SELECT "createdAt" >= ${start} AS isnow, COUNT(*) AS booked,
          COUNT(*) FILTER (WHERE ${DONE_SQL}) AS completed,
          COUNT(*) FILTER (WHERE ${MISSED_SQL}) AS missed,
          SUM("fareTotal") FILTER (WHERE ${DONE_SQL}) AS fares,
          COUNT(DISTINCT "passengerId") AS riders,
          COUNT(DISTINCT "driverId") FILTER (WHERE ${DONE_SQL}) AS drivers
        FROM "Trip"
        WHERE (("createdAt" >= ${start} AND "createdAt" < ${end}) OR ("createdAt" >= ${beforeFrom} AND "createdAt" < ${beforeTo}))
          AND status <> 'SCHEDULED'
        GROUP BY 1`,
      this.riderSteps(start, end),
      this.driverSteps(start, end),
      this.cityTrips(start, end, unit),
    ]);

    const usersOf = (app: AppKind): AppGrowth => {
      const r = userTotals.find((t) => t.app === app);
      return { new: { now: n(r?.new), before: n(r?.newbefore) }, total: n(r?.total), totalAtStart: n(r?.atstart) };
    };
    const tripsNow = tripTotals.find((t) => t.isnow);
    const tripsBefore = tripTotals.find((t) => !t.isnow);
    const compared = (key: 'booked' | 'completed' | 'missed' | 'fares' | 'riders' | 'drivers'): Compared => ({ now: n(tripsNow?.[key]), before: n(tripsBefore?.[key]) });
    const step = unit === 'hour' ? HOUR_MS : DAY_MS;
    const starts = Array.from({ length: Math.ceil((end.getTime() - start.getTime()) / step) }, (_, i) => new Date(start.getTime() + i * step));

    return {
      from: start.toISOString(),
      to: end.toISOString(),
      days,
      unit,
      beforeFrom: beforeFrom.toISOString(),
      beforeTo: beforeTo.toISOString(),
      users: { rider: usersOf(AppKind.PASSENGER), driver: usersOf(AppKind.DRIVER) },
      trips: {
        booked: compared('booked'),
        completed: compared('completed'),
        missed: compared('missed'),
        fares: compared('fares'),
        activeRiders: compared('riders'),
        activeDrivers: compared('drivers'),
      },
      riderSteps,
      driverSteps,
      buckets: starts.map((at) => {
        const bucket = bucketOf(at, unit);
        const users = (app: AppKind) => n(userBuckets.find((u) => u.bucket === bucket && u.app === app)?.new);
        const trips = tripBuckets.find((t) => t.bucket === bucket);
        return {
          start: at.toISOString(),
          newRiders: users(AppKind.PASSENGER),
          newDrivers: users(AppKind.DRIVER),
          booked: n(trips?.booked),
          completed: n(trips?.completed),
          cancelled: n(trips?.cancelled),
          missed: n(trips?.missed),
          fares: n(trips?.fares),
          activeRiders: n(trips?.riders),
          activeDrivers: n(trips?.drivers),
        };
      }),
      cities: cityTrips.map(({ byBucket, ...city }) => ({
        ...city,
        buckets: starts.map((at) => ({ start: at.toISOString(), ...(byBucket.get(bucketOf(at, unit)) ?? cityCounts()) })),
      })),
    };
  }

  /** Trips booked in [start, end) by the city of the pickup, in all and per hour or day. */
  private async cityTrips(start: Date, end: Date, unit: Period['unit']): Promise<(Omit<CityTrips, 'buckets'> & { byBucket: Map<string, CityTripCounts> })[]> {
    const range = Prisma.sql`"createdAt" >= ${start} AND "createdAt" < ${end} AND status <> 'SCHEDULED'`;
    const [cities, cells] = await Promise.all([
      this.prisma.city.findMany({ select: { id: true, name: true, isActive: true, h3Resolution: true, serviceCells: true }, orderBy: [{ isActive: 'desc' }, { name: 'asc' }] }),
      this.prisma.$queryRaw<{ cell: string }[]>`SELECT DISTINCT "pickupCell" AS cell FROM "Trip" WHERE ${range} AND "pickupCell" IS NOT NULL`,
    ]);
    const cityOf = citiesOfCells(cells.map((c) => c.cell), cities);
    // One row per city and hour or day, and one per city with a null bucket: riders and drivers of a day don't add up.
    const rows = await this.prisma.$queryRaw<({ city: string | null; bucket: string | null } & CityRow)[]>`
      SELECT city, bucket, COUNT(*) AS booked,
        COUNT(*) FILTER (WHERE done) AS completed,
        COUNT(*) FILTER (WHERE cancelled) AS cancelled,
        COUNT(*) FILTER (WHERE cancelled AND "cancelledBy" = 'PASSENGER') AS byrider,
        COUNT(*) FILTER (WHERE cancelled AND "cancelledBy" = 'DRIVER') AS bydriver,
        COUNT(*) FILTER (WHERE missed) AS missed,
        SUM("fareTotal") FILTER (WHERE done) AS fares,
        COUNT(DISTINCT "passengerId") AS riders,
        COUNT(DISTINCT "driverId") FILTER (WHERE done) AS drivers
      FROM (
        SELECT m.city, ${bucketSql(Prisma.sql`"createdAt"`, unit)} AS bucket, "cancelledBy", "fareTotal", "passengerId", "driverId",
          ${DONE_SQL} AS done, ${MISSED_SQL} AS missed, ${CANCELLED_SQL} AS cancelled
        FROM "Trip" LEFT JOIN unnest(${[...cityOf.keys()]}::text[], ${[...cityOf.values()]}::text[]) AS m(cell, city) ON m.cell = "pickupCell"
        WHERE ${range}
      ) t GROUP BY GROUPING SETS ((city, bucket), (city))`;
    const of = (id: string | null) => {
      const mine = rows.filter((r) => r.city === id);
      return {
        ...cityCounts(mine.find((r) => r.bucket === null)),
        byBucket: new Map(mine.flatMap((r) => (r.bucket === null ? [] : [[r.bucket, cityCounts(r)] as const]))),
      };
    };
    const inCities = cities.filter((c) => c.isActive || rows.some((r) => r.city === c.id)).map((c) => ({ id: c.id, name: c.name, ...of(c.id) }));
    const outside = of(null);
    return [
      ...inCities.sort((a, b) => b.booked - a.booked),
      ...(outside.booked > 0 ? [{ id: null, name: null, ...outside }] : []),
    ];
  }

  /** People whose first rider-app sign-in is in [start, end), without deleted accounts. */
  private async riderSteps(start: Date, end: Date): Promise<Analytics['riderSteps']> {
    const [r] = await this.prisma.$queryRaw<Counts<'signedin' | 'named' | 'booked' | 'completed' | 'repeated'>[]>`
      SELECT COUNT(*) AS signedin,
        COUNT(*) FILTER (WHERE u.name IS NOT NULL OR t.booked > 0) AS named,
        COUNT(*) FILTER (WHERE t.booked > 0) AS booked,
        COUNT(*) FILTER (WHERE t.done > 0) AS completed,
        COUNT(*) FILTER (WHERE t.done > 1) AS repeated
      FROM (${joinedIn(AppKind.PASSENGER, start, end)}) j
      JOIN "User" u ON u.id = j."userId" AND u."deletedAt" IS NULL
      CROSS JOIN LATERAL (SELECT COUNT(*) AS booked, COUNT(*) FILTER (WHERE ${DONE_SQL}) AS done FROM "Trip" WHERE "passengerId" = u.id) t`;
    return { signedIn: n(r?.signedin), named: n(r?.named), booked: n(r?.booked), completed: n(r?.completed), repeated: n(r?.repeated) };
  }

  /**
   * People whose first driver-app sign-in is in [start, end), without deleted accounts. A driver who completed a trip
   * was approved, and an approved one (or one put on hold since) had sent their documents, whatever those say now.
   */
  private async driverSteps(start: Date, end: Date): Promise<Analytics['driverSteps']> {
    const [r] = await this.prisma.$queryRaw<Counts<'signedin' | 'registered' | 'documents' | 'approved' | 'completed'>[]>`
      SELECT COUNT(*) AS signedin,
        COUNT(*) FILTER (WHERE "isRegistered") AS registered,
        COUNT(*) FILTER (WHERE docs >= ${UPLOAD_DOCS.length} OR "isApproved" OR done > 0) AS documents,
        COUNT(*) FILTER (WHERE "isApproved" OR done > 0) AS approved,
        COUNT(*) FILTER (WHERE done > 0) AS completed
      FROM (
        SELECT d.id IS NOT NULL AS "isRegistered",
          COALESCE(d.status IN ('APPROVED', 'ON_HOLD'), false) AS "isApproved",
          (SELECT COUNT(*) FROM "KycDocument" k WHERE k."driverId" = d.id AND k.status <> 'NOT_UPLOADED' AND k.type::text IN (${Prisma.join([...UPLOAD_DOCS])})) AS docs,
          (SELECT COUNT(*) FROM "Trip" WHERE "driverId" = d.id AND ${DONE_SQL}) AS done
        FROM (${joinedIn(AppKind.DRIVER, start, end)}) j
        JOIN "User" u ON u.id = j."userId" AND u."deletedAt" IS NULL
        LEFT JOIN "Driver" d ON d."userId" = u.id
      ) x`;
    return { signedIn: n(r?.signedin), registered: n(r?.registered), documents: n(r?.documents), approved: n(r?.approved), completed: n(r?.completed) };
  }
}

type CityRow = Counts<'booked' | 'completed' | 'cancelled' | 'byrider' | 'bydriver' | 'missed' | 'fares' | 'riders' | 'drivers'>;

function cityCounts(r?: CityRow): CityTripCounts {
  return {
    booked: n(r?.booked),
    completed: n(r?.completed),
    cancelled: n(r?.cancelled),
    byRider: n(r?.byrider),
    byDriver: n(r?.bydriver),
    missed: n(r?.missed),
    fares: n(r?.fares),
    activeRiders: n(r?.riders),
    activeDrivers: n(r?.drivers),
  };
}

/** The people whose first sign-in to [app] is in [start, end). */
function joinedIn(app: AppKind, start: Date, end: Date): Prisma.Sql {
  return Prisma.sql`SELECT s."userId" FROM "SignIn" s WHERE s.app = ${app}::"AppKind" AND s.at >= ${start} AND s.at < ${end} AND ${IS_FIRST_SQL} GROUP BY 1`;
}
