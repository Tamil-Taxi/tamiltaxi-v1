// The dispatch log ("Who got this ride") and the drivers near a searching trip's pickup, as the admin trip page words
// them. Pure (unit-tested).
import { TIME_ZONE } from "./format";
import type { DispatchLog, DispatchOffer, DispatchSearch, NearbyDriverState, TripStatus } from "./types";

/** How often a searching or running trip's page refreshes (no admin realtime channel). */
export const SEARCHING_REFRESH_MS = 10_000;

export type DispatchTone = "success" | "warning" | "error" | "brand" | "neutral" | "muted";

/** "24 s", "1 min 30 s", "2 min", "1 h 5 min". */
export function formatSeconds(total: number): string {
  const s = Math.max(0, Math.round(total));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return s % 60 ? `${min} min ${s % 60} s` : `${min} min`;
  return min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${Math.floor(min / 60)} h`;
}

const clock = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });

/** "9:41:31 pm": search rounds and offers seconds apart. */
export function formatClock(value: string | Date): string {
  return clock.format(value instanceof Date ? value : new Date(value)).toLowerCase();
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

const WITH_DRIVER: readonly TripStatus[] = ["DRIVER_ASSIGNED", "DRIVER_ARRIVED", "IN_PROGRESS", "PICKED_UP"];

/** A driver is on the trip now, so its page shows where they are. */
export function isWithDriver(status: TripStatus): boolean {
  return WITH_DRIVER.includes(status);
}

/** Statuses of a trip a driver has taken. */
const HAS_DRIVER: readonly TripStatus[] = [...WITH_DRIVER, "COMPLETED", "DELIVERED"];

/**
 * The card's headline: "Driver found in 24 s", "Searching: 3 searches, 1 offer so far", "No driver: 12 searches,
 * 3 offers in 1 min 30 s", "Cancelled while searching: …". Null when nothing was logged (booked before the log, or
 * never searched).
 */
export function dispatchHeadline(log: DispatchLog, status: TripStatus): { text: string; tone: DispatchTone } | null {
  const { summary: s } = log;
  if (log.searches.length === 0 && log.offers.length === 0) return null;
  const counts = `${count(s.searchRounds, "search", "searches")}, ${count(s.offersSent, "offer", "offers")}`;
  const took = s.waitSeconds !== null ? ` in ${formatSeconds(s.waitSeconds)}` : "";
  if (status === "SEARCHING") return { text: `Searching: ${counts} so far`, tone: "brand" };
  if (s.acceptedAt) return { text: `Driver found${took}`, tone: "success" };
  // The accept wasn't logged (a failed write): the trip's status still says a driver took it.
  if (HAS_DRIVER.includes(status)) return { text: "Driver found", tone: "success" };
  if (status === "CANCELLED") return { text: `Cancelled while searching: ${counts}${took}`, tone: "neutral" };
  return { text: `No driver: ${counts}${took}`, tone: "warning" };
}

const km = (n: number): string => `${Number(n.toFixed(1))} km`;

/** What a batch found: "3 free drivers in range, 2 could take it" or "No free driver in range". */
export function foundLine(s: Pick<DispatchSearch, "inRange" | "eligible">): string {
  if (s.inRange === 0) return "No free driver in range";
  return `${count(s.inRange, "free driver", "free drivers")} in range, ${s.eligible === 0 ? "none" : s.eligible} could take it`;
}

/**
 * Why drivers in range were left out: "Left out: 1 said no, 2 by their booking preferences". Without the reasons
 * (rounds logged before they were kept), only how many; null when nobody was.
 */
export function leftOutLine(s: DispatchSearch): string | null {
  const left = s.inRange - s.eligible;
  if (left <= 0) return null;
  const reasons = [
    s.saidNo && `${s.saidNo} said no or dropped this trip`,
    s.paused && `${s.paused} paused`,
    s.ownAccount && "the rider's own driver account",
    s.prefsMismatch && `${s.prefsMismatch} by their booking preferences`,
  ].filter(Boolean);
  return `Left out: ${reasons.length ? reasons.join(", ") : count(left, "driver", "drivers")}`;
}

/** "Ran 7 times, last at 9:41:31 pm" for a batch that found the same again; null when it ran once. */
export function repeatLine(s: Pick<DispatchSearch, "repeats" | "lastAt">): string | null {
  return s.repeats > 1 ? `Ran ${s.repeats} times, last at ${formatClock(s.lastAt)}` : null;
}

/** "1.2 km · 4 min to the pickup"; null when the driver had no GPS fix (and for skips). */
export function pickupLine(o: Pick<DispatchOffer, "pickupKm" | "pickupEtaMin">): string | null {
  if (o.pickupKm === null && o.pickupEtaMin === null) return null;
  return [o.pickupKm !== null && km(o.pickupKm), o.pickupEtaMin !== null && `${o.pickupEtaMin} min`].filter(Boolean).join(" · ") + " to the pickup";
}

/** The offer's outcome pill ("Declined after 4 s", "No answer in 15 s") and what it means. */
export function offerOutcome(o: Pick<DispatchOffer, "outcome" | "answerSeconds">): { label: string; tone: DispatchTone; hint: string | null } {
  const after = o.answerSeconds !== null ? ` after ${formatSeconds(o.answerSeconds)}` : "";
  switch (o.outcome) {
    case null:
      return { label: "Waiting for an answer", tone: "brand", hint: null };
    case "ACCEPTED":
      return { label: `Accepted${after}`, tone: "success", hint: null };
    case "DECLINED":
      return { label: `Declined${after}`, tone: "error", hint: null };
    case "TIMED_OUT":
      return { label: o.answerSeconds !== null ? `No answer in ${formatSeconds(o.answerSeconds)}` : "No answer", tone: "warning", hint: null };
    case "RELEASED":
      return { label: `Passed on${after}`, tone: "neutral", hint: "They took another trip or were paused (not counted against them)" };
    case "CLOSED":
      return { label: `Closed${after}`, tone: "neutral", hint: "Another driver took it, the rider cancelled or the search ended" };
    case "SKIPPED_BUSY":
      return { label: "Skipped: on a trip", tone: "muted", hint: "Next in line, but on another trip: nothing was sent" };
    case "SKIPPED_FULL":
      return { label: "Skipped: requests full", tone: "muted", hint: "Next in line, but already had as many requests open as allowed: nothing was sent" };
  }
}

export const isSkip = (o: Pick<DispatchOffer, "outcome">): boolean => o.outcome === "SKIPPED_BUSY" || o.outcome === "SKIPPED_FULL";

/** An offer in its batch. */
export interface BatchOffer {
  readonly offer: DispatchOffer;
  /** Which request to this driver for this trip it is (2: asked again); null for skips. */
  readonly attempt: number | null;
  /** Who took the trip, when that is what closed this offer. */
  readonly takenBy: string | null;
}

/** A search round and the offers sent from it. [search] null: offers logged before any round (its write failed). */
export interface DispatchBatch {
  readonly search: DispatchSearch | null;
  readonly offers: BatchOffer[];
}

/** An accept closes the other open offers at once; allow for slow writes. */
const CLOSED_BY_ACCEPT_MS = 5_000;

/** The log as batches, oldest first: each search round with the offers made until the next one. */
export function dispatchBatches(log: Pick<DispatchLog, "searches" | "offers">): DispatchBatch[] {
  const searches = [...log.searches].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const batches: DispatchBatch[] = searches.map((search) => ({ search, offers: [] }));
  const early: DispatchBatch = { search: null, offers: [] };
  const attempts = new Map<string, number>();
  const accepts = log.offers.filter((o) => o.outcome === "ACCEPTED" && o.answeredAt);
  for (const offer of [...log.offers].sort((a, b) => Date.parse(a.offeredAt) - Date.parse(b.offeredAt))) {
    let attempt: number | null = null;
    if (!isSkip(offer)) {
      attempt = (attempts.get(offer.driver.id) ?? 0) + 1;
      attempts.set(offer.driver.id, attempt);
    }
    const closedAt = offer.outcome === "CLOSED" && offer.answeredAt ? Date.parse(offer.answeredAt) : null;
    const taker = closedAt === null ? undefined : accepts.find((a) => Math.abs(closedAt - Date.parse(a.answeredAt!)) <= CLOSED_BY_ACCEPT_MS);
    const batch = batches.findLast((b) => Date.parse(b.search!.at) <= Date.parse(offer.offeredAt)) ?? early;
    batch.offers.push({ offer, attempt, takenBy: taker ? (taker.driver.name ?? "Another driver") : null });
  }
  return early.offers.length ? [early, ...batches] : batches;
}

const TALLY: readonly (readonly [DispatchOffer["outcome"], string])[] = [
  ["ACCEPTED", "accepted"],
  [null, "waiting"],
  ["DECLINED", "declined"],
  ["TIMED_OUT", "no answer"],
  ["RELEASED", "passed on"],
  ["CLOSED", "closed"],
  ["SKIPPED_BUSY", "skipped, on a trip"],
  ["SKIPPED_FULL", "skipped, requests full"],
];

/** How offers ended: "1 accepted · 1 closed"; "No request sent" without any. */
export function tallyLine(offers: readonly Pick<DispatchOffer, "outcome">[]): string {
  const parts = TALLY.flatMap(([outcome, label]) => {
    const n = offers.filter((o) => o.outcome === outcome).length;
    return n ? [`${n} ${label}`] : [];
  });
  return parts.length ? parts.join(" · ") : "No request sent";
}

/** The figures on top of the card. */
export function dispatchFigures(log: DispatchLog): { label: string; value: string; note: string | null }[] {
  const { summary: s } = log;
  const sent = log.offers.filter((o) => !isSkip(o));
  const radii = log.searches.map((x) => x.radiusKm);
  const [from, to] = [Math.min(...radii), Math.max(...radii)];
  return [
    { label: s.acceptedAt ? "Time to accept" : "Time searched", value: s.waitSeconds !== null ? formatSeconds(s.waitSeconds) : "-", note: null },
    { label: "Search batches", value: String(log.searches.length), note: s.searchRounds > log.searches.length ? `${s.searchRounds} searches in all` : null },
    { label: "Search radius", value: radii.length ? km(to) : "-", note: radii.length && km(from) !== km(to) ? `Widened from ${km(from)}` : null },
    { label: "Requests sent", value: String(sent.length), note: sent.length ? `To ${count(new Set(sent.map((o) => o.driver.id)).size, "driver", "drivers")}` : null },
  ];
}

/** "+36 s": how long after the first search something happened; null at the start. */
export function sinceStart(log: Pick<DispatchLog, "summary">, at: string): string | null {
  const start = log.summary.firstSearchAt;
  const s = start ? Math.round((Date.parse(at) - Date.parse(start)) / 1000) : 0;
  return s > 0 ? `+${formatSeconds(s)}` : null;
}

/** The drivers-near-the-pickup list's state pill. */
export const NEARBY_STATE: Record<NearbyDriverState, { label: string; tone: DispatchTone }> = {
  FREE: { label: "Free", tone: "success" },
  OFFERED: { label: "Has the request", tone: "brand" },
  DECLINED: { label: "Declined", tone: "error" },
  ON_TRIP: { label: "On a trip", tone: "neutral" },
  OFFLINE: { label: "Offline", tone: "muted" },
  EXCLUDED: { label: "Dropped this trip", tone: "error" },
};
