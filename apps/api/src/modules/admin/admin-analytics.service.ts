import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AppKind, type DriverStatus } from '../../generated/prisma/enums.js';
import { istDateOf, istDayStart } from '../automations/reminders.js';
import { UPLOAD_DOCS } from '../kyc/driver-approval.js';
import { MISSED_SQL } from './admin-missed.service.js';
import type { Paged } from './admin.types.js';

const DAY_MS = 86_400_000;

/** A total and the same total for the time before it (as many days, up to the same time of day). */
export interface Compared {
  readonly now: number;
  readonly before: number;
}

/** Sign-ins to one app. */
export interface AppSignIns {
  readonly total: Compared;
  /** Their first sign-in to this app: new people. */
  readonly first: Compared;
  /** Different people who signed in. */
  readonly people: number;
}

/** One IST day. */
export interface AnalyticsDay {
  readonly date: string;
  readonly riderFirst: number;
  readonly riderReturning: number;
  readonly driverFirst: number;
  readonly driverReturning: number;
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

export interface Analytics {
  readonly days: number;
  /** Midnight IST of the first day. */
  readonly from: string;
  /** Where the time compared with starts. */
  readonly beforeFrom: string;
  /** From here every sign-in is counted; earlier, only each person's first and latest. Null: none counted yet. */
  readonly signInsCompleteFrom: string | null;
  readonly signIns: { readonly rider: AppSignIns; readonly driver: AppSignIns };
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
  /** How far the people who first signed in to the rider app in this time have got; each step is part of the one before. */
  readonly riderSteps: { readonly signedIn: number; readonly named: number; readonly booked: number; readonly completed: number; readonly repeated: number };
  /** The same for the driver app. */
  readonly driverSteps: { readonly signedIn: number; readonly registered: number; readonly documents: number; readonly approved: number; readonly completed: number };
  /** Oldest first, every day of the period. */
  readonly daily: AnalyticsDay[];
}

/** One sign-in in the list. */
export interface SignInRow {
  readonly id: string;
  readonly app: AppKind;
  readonly at: Date;
  /** Their first to this app. */
  readonly isFirst: boolean;
  readonly user: {
    readonly id: string;
    readonly name: string | null;
    readonly phone: string;
    readonly deletedAt: Date | null;
    /** Trips booked as a rider. */
    readonly _count: { readonly trips: number };
    readonly driver: { readonly id: string; readonly status: DriverStatus } | null;
  };
}

type Count = bigint | number | null;
type Counts<K extends string> = Record<K, Count>;

const n = (v: Count | undefined): number => Number(v ?? 0);

const DONE_SQL = Prisma.sql`status IN ('COMPLETED', 'DELIVERED')`;
/** No earlier sign-in to the same app: theirs is the first. */
const IS_FIRST_SQL = Prisma.sql`NOT EXISTS (SELECT 1 FROM "SignIn" e WHERE e."userId" = s."userId" AND e.app = s.app AND e.at < s.at)`;
/** The IST date ("2026-12-15") of a UTC timestamp column. */
const istDate = (column: Prisma.Sql): Prisma.Sql => Prisma.sql`to_char(${column} AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`;

/** Analytics over the last days: sign-ins to both apps, how far new people get, and trips. */
@Injectable()
export class AdminAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(days: number, now = new Date()): Promise<Analytics> {
    const from = periodStart(days, now);
    // The time before it, as long as this one so far: today's unfinished day is compared with an unfinished day.
    const beforeFrom = new Date(from.getTime() - days * DAY_MS);
    const beforeTo = new Date(now.getTime() - days * DAY_MS);
    const [signInDays, signInTotals, tripDays, tripTotals, riderSteps, driverSteps, complete] = await Promise.all([
      this.prisma.$queryRaw<({ app: AppKind; date: string } & Counts<'total' | 'first'>)[]>`
        SELECT s.app::text AS app, ${istDate(Prisma.sql`s.at`)} AS date, COUNT(*) AS total, COUNT(*) FILTER (WHERE ${IS_FIRST_SQL}) AS first
        FROM "SignIn" s WHERE s.at >= ${from} GROUP BY 1, 2`,
      this.prisma.$queryRaw<({ app: AppKind } & Counts<'total' | 'totalbefore' | 'first' | 'firstbefore' | 'people'>)[]>`
        SELECT app::text AS app,
          COUNT(*) FILTER (WHERE at >= ${from}) AS total, COUNT(*) FILTER (WHERE at < ${beforeTo}) AS totalbefore,
          COUNT(*) FILTER (WHERE at >= ${from} AND "isFirst") AS first, COUNT(*) FILTER (WHERE at < ${beforeTo} AND "isFirst") AS firstbefore,
          COUNT(DISTINCT "userId") FILTER (WHERE at >= ${from}) AS people
        FROM (SELECT s.app, s.at, s."userId", ${IS_FIRST_SQL} AS "isFirst" FROM "SignIn" s WHERE s.at >= ${beforeFrom}) x
        GROUP BY 1`,
      this.prisma.$queryRaw<({ date: string } & Counts<'booked' | 'completed' | 'cancelled' | 'missed' | 'fares' | 'riders' | 'drivers'>)[]>`
        SELECT ${istDate(Prisma.sql`"createdAt"`)} AS date, COUNT(*) AS booked,
          COUNT(*) FILTER (WHERE ${DONE_SQL}) AS completed,
          COUNT(*) FILTER (WHERE status = 'CANCELLED' AND NOT ${MISSED_SQL}) AS cancelled,
          COUNT(*) FILTER (WHERE ${MISSED_SQL}) AS missed,
          SUM("fareTotal") FILTER (WHERE ${DONE_SQL}) AS fares,
          COUNT(DISTINCT "passengerId") AS riders,
          COUNT(DISTINCT "driverId") FILTER (WHERE ${DONE_SQL}) AS drivers
        FROM "Trip" WHERE "createdAt" >= ${from} AND status <> 'SCHEDULED' GROUP BY 1`,
      this.prisma.$queryRaw<({ isnow: boolean } & Counts<'booked' | 'completed' | 'missed' | 'fares' | 'riders' | 'drivers'>)[]>`
        SELECT "createdAt" >= ${from} AS isnow, COUNT(*) AS booked,
          COUNT(*) FILTER (WHERE ${DONE_SQL}) AS completed,
          COUNT(*) FILTER (WHERE ${MISSED_SQL}) AS missed,
          SUM("fareTotal") FILTER (WHERE ${DONE_SQL}) AS fares,
          COUNT(DISTINCT "passengerId") AS riders,
          COUNT(DISTINCT "driverId") FILTER (WHERE ${DONE_SQL}) AS drivers
        FROM "Trip"
        WHERE ("createdAt" >= ${from} OR ("createdAt" >= ${beforeFrom} AND "createdAt" < ${beforeTo})) AND status <> 'SCHEDULED'
        GROUP BY 1`,
      this.riderSteps(from),
      this.driverSteps(from),
      this.prisma.signIn.findFirst({ where: { isBackfilled: false }, orderBy: { at: 'asc' }, select: { at: true } }),
    ]);

    const signInsOf = (app: AppKind): AppSignIns => {
      const r = signInTotals.find((t) => t.app === app);
      return { total: { now: n(r?.total), before: n(r?.totalbefore) }, first: { now: n(r?.first), before: n(r?.firstbefore) }, people: n(r?.people) };
    };
    const tripsNow = tripTotals.find((t) => t.isnow);
    const tripsBefore = tripTotals.find((t) => !t.isnow);
    const compared = (key: 'booked' | 'completed' | 'missed' | 'fares' | 'riders' | 'drivers'): Compared => ({ now: n(tripsNow?.[key]), before: n(tripsBefore?.[key]) });

    return {
      days,
      from: from.toISOString(),
      beforeFrom: beforeFrom.toISOString(),
      signInsCompleteFrom: complete?.at.toISOString() ?? null,
      signIns: { rider: signInsOf(AppKind.PASSENGER), driver: signInsOf(AppKind.DRIVER) },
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
      daily: Array.from({ length: days }, (_, i) => {
        const date = istDateOf(new Date(from.getTime() + i * DAY_MS));
        const rider = signInDays.find((s) => s.date === date && s.app === AppKind.PASSENGER);
        const driver = signInDays.find((s) => s.date === date && s.app === AppKind.DRIVER);
        const trips = tripDays.find((t) => t.date === date);
        return {
          date,
          riderFirst: n(rider?.first),
          riderReturning: n(rider?.total) - n(rider?.first),
          driverFirst: n(driver?.first),
          driverReturning: n(driver?.total) - n(driver?.first),
          booked: n(trips?.booked),
          completed: n(trips?.completed),
          cancelled: n(trips?.cancelled),
          missed: n(trips?.missed),
          fares: n(trips?.fares),
          activeRiders: n(trips?.riders),
          activeDrivers: n(trips?.drivers),
        };
      }),
    };
  }

  /** Sign-ins to [app], newest first. */
  async signIns(q: { app: AppKind; days: number; page: number; pageSize: number }, now = new Date()): Promise<Paged<SignInRow>> {
    const where = { app: q.app, at: { gte: periodStart(q.days, now) } };
    const [total, rows] = await Promise.all([
      this.prisma.signIn.count({ where }),
      this.prisma.signIn.findMany({
        where,
        orderBy: [{ at: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: {
          id: true,
          app: true,
          at: true,
          user: {
            select: { id: true, name: true, phone: true, deletedAt: true, _count: { select: { trips: true } }, driver: { select: { id: true, status: true } } },
          },
        },
      }),
    ]);
    const firsts = await this.prisma.signIn.groupBy({
      by: ['userId'],
      where: { app: q.app, userId: { in: [...new Set(rows.map((r) => r.user.id))] } },
      _min: { at: true },
    });
    const firstAt = new Map(firsts.map((f) => [f.userId, f._min.at?.getTime()]));
    return { items: rows.map((r) => ({ ...r, isFirst: firstAt.get(r.user.id) === r.at.getTime() })), total, page: q.page, pageSize: q.pageSize };
  }

  /** People whose first rider-app sign-in is since [from], without deleted accounts. */
  private async riderSteps(from: Date): Promise<Analytics['riderSteps']> {
    const [r] = await this.prisma.$queryRaw<Counts<'signedin' | 'named' | 'booked' | 'completed' | 'repeated'>[]>`
      SELECT COUNT(*) AS signedin,
        COUNT(*) FILTER (WHERE u.name IS NOT NULL OR t.booked > 0) AS named,
        COUNT(*) FILTER (WHERE t.booked > 0) AS booked,
        COUNT(*) FILTER (WHERE t.done > 0) AS completed,
        COUNT(*) FILTER (WHERE t.done > 1) AS repeated
      FROM (${joinedSince(AppKind.PASSENGER, from)}) j
      JOIN "User" u ON u.id = j."userId" AND u."deletedAt" IS NULL
      CROSS JOIN LATERAL (SELECT COUNT(*) AS booked, COUNT(*) FILTER (WHERE ${DONE_SQL}) AS done FROM "Trip" WHERE "passengerId" = u.id) t`;
    return { signedIn: n(r?.signedin), named: n(r?.named), booked: n(r?.booked), completed: n(r?.completed), repeated: n(r?.repeated) };
  }

  /**
   * People whose first driver-app sign-in is since [from], without deleted accounts. A driver who completed a trip was
   * approved, and an approved one (or one put on hold since) had sent their documents, whatever those say now.
   */
  private async driverSteps(from: Date): Promise<Analytics['driverSteps']> {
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
        FROM (${joinedSince(AppKind.DRIVER, from)}) j
        JOIN "User" u ON u.id = j."userId" AND u."deletedAt" IS NULL
        LEFT JOIN "Driver" d ON d."userId" = u.id
      ) x`;
    return { signedIn: n(r?.signedin), registered: n(r?.registered), documents: n(r?.documents), approved: n(r?.approved), completed: n(r?.completed) };
  }
}

/** Midnight IST [days] − 1 days ago: the period's last day is today. */
function periodStart(days: number, now: Date): Date {
  return new Date(istDayStart(now).getTime() - (days - 1) * DAY_MS);
}

/** The people whose first sign-in to [app] is since [from]. */
function joinedSince(app: AppKind, from: Date): Prisma.Sql {
  return Prisma.sql`SELECT s."userId" FROM "SignIn" s WHERE s.app = ${app}::"AppKind" AND s.at >= ${from} AND ${IS_FIRST_SQL} GROUP BY 1`;
}
