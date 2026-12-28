import type { Prisma } from '../../generated/prisma/client.js';
import { type CancelCode, type CancelledBy, type TripKind, TripOfferOutcome, TripStatus, type VehicleKind } from '../../generated/prisma/enums.js';
import { istDayStart } from '../automations/reminders.js';

export const REQUEST_PERIODS = ['today', 'week', 'month', 'all'] as const;
export type RequestPeriod = (typeof REQUEST_PERIODS)[number];

/** `all`: every request the driver got. `completed` and `cancelled` are parts of `accepted`; `skipped` never reached them. */
export const REQUEST_SHOWS = ['all', 'accepted', 'completed', 'cancelled', 'declined', 'ignored', 'closed', 'released', 'skipped'] as const;
export type RequestShow = (typeof REQUEST_SHOWS)[number];

const DAY_MS = 86_400_000;
const SKIPS = [TripOfferOutcome.SKIPPED_BUSY, TripOfferOutcome.SKIPPED_FULL];

/** Where [period] starts: today is the IST day, week and month the last 7 and 30 days; null for all. */
export function requestsSince(period: RequestPeriod, now: Date): Date | null {
  if (period === 'all') return null;
  if (period === 'today') return istDayStart(now);
  return new Date(now.getTime() - (period === 'week' ? 7 : 30) * DAY_MS);
}

/** The [driverId]'s logged requests that [show] counts. */
export function requestsWhere(driverId: string, show: RequestShow, since: Date | null): Prisma.TripOfferWhereInput {
  const mine: Prisma.TripOfferWhereInput = { driverId, ...(since && { offeredAt: { gte: since } }) };
  const dropped: Prisma.TripWhereInput = { cancellations: { some: { driverId } } };
  switch (show) {
    case 'all':
      // An open request has no outcome, which SQL's NOT IN would leave out.
      return { ...mine, OR: [{ outcome: null }, { outcome: { notIn: SKIPS } }] };
    case 'accepted':
      return { ...mine, outcome: TripOfferOutcome.ACCEPTED };
    case 'completed':
      return { ...mine, outcome: TripOfferOutcome.ACCEPTED, trip: { driverId, status: { in: [TripStatus.COMPLETED, TripStatus.DELIVERED] } } };
    case 'cancelled':
      return { ...mine, outcome: TripOfferOutcome.ACCEPTED, trip: dropped };
    case 'declined':
      return { ...mine, outcome: TripOfferOutcome.DECLINED };
    case 'ignored':
      return { ...mine, outcome: TripOfferOutcome.TIMED_OUT };
    case 'closed':
      // One the log left open counts as closed once its trip stopped searching (as on the trip page).
      return { ...mine, OR: [{ outcome: TripOfferOutcome.CLOSED }, { outcome: null, trip: { status: { not: TripStatus.SEARCHING } } }] };
    case 'released':
      return { ...mine, outcome: TripOfferOutcome.RELEASED };
    case 'skipped':
      return { ...mine, outcome: { in: SKIPS } };
  }
}

export interface DriverRequestView {
  readonly id: string;
  readonly offeredAt: Date;
  /** Null while the request is open. */
  readonly outcome: TripOfferOutcome | null;
  readonly answerSeconds: number | null;
  readonly pickupKm: number | null;
  readonly pickupEtaMin: number | null;
  readonly isByHand: boolean;
  readonly trip: {
    readonly id: string;
    readonly kind: TripKind;
    readonly vehicleKind: VehicleKind;
    readonly status: TripStatus;
    readonly pickupName: string;
    readonly dropName: string;
    readonly fareTotal: number;
    /** Another driver has (or had) the trip. */
    readonly isWithOther: boolean;
  };
  /** How the trip was cancelled while this driver had it (accepted requests only). */
  readonly cancelled: { readonly by: CancelledBy; readonly code: CancelCode } | null;
}

/** GET /admin/drivers/:id/requests. */
export interface DriverRequestsPage {
  readonly items: DriverRequestView[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly counts: Record<RequestShow, number>;
}

/** What a request row reads. */
export const requestSelect = (driverId: string) =>
  ({
    id: true,
    offeredAt: true,
    answeredAt: true,
    outcome: true,
    pickupKm: true,
    pickupEtaMin: true,
    byId: true,
    trip: {
      select: {
        id: true,
        kind: true,
        vehicleKind: true,
        status: true,
        pickupName: true,
        dropName: true,
        fareTotal: true,
        driverId: true,
        cancellations: { where: { driverId }, orderBy: { createdAt: 'desc' }, take: 1, select: { by: true, code: true } },
      },
    },
  }) satisfies Prisma.TripOfferSelect;

type RequestRow = Prisma.TripOfferGetPayload<{ select: ReturnType<typeof requestSelect> }>;

export function requestView(driverId: string, row: RequestRow): DriverRequestView {
  const { driverId: holder, cancellations, ...trip } = row.trip;
  const outcome = row.outcome ?? (trip.status === TripStatus.SEARCHING ? null : TripOfferOutcome.CLOSED);
  return {
    id: row.id,
    offeredAt: row.offeredAt,
    outcome,
    answerSeconds: row.answeredAt ? Math.max(0, Math.round((row.answeredAt.getTime() - row.offeredAt.getTime()) / 1000)) : null,
    pickupKm: row.pickupKm,
    pickupEtaMin: row.pickupEtaMin,
    isByHand: row.byId !== null,
    trip: { ...trip, isWithOther: holder !== null && holder !== driverId },
    cancelled: outcome === TripOfferOutcome.ACCEPTED ? (cancellations[0] ?? null) : null,
  };
}
