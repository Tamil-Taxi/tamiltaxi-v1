// The driver page's "Ride requests" card: its filters and wording. Pure (unit-tested).
import type { DispatchTone } from "./dispatch";
import { humanize } from "./format";
import { withQuery } from "./paging";
import type { DriverRequest, DriverRequests, RequestPeriod, RequestShow } from "./types";

export const REQUEST_PERIODS: readonly { value: RequestPeriod; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 days" },
  { value: "month", label: "Last 30 days" },
  { value: "all", label: "All time" },
];
export const DEFAULT_REQUEST_PERIOD: RequestPeriod = "month";

/** The counts, each a filter of the list. */
export const REQUEST_TILES: readonly { show: RequestShow; label: string; hint: string }[] = [
  { show: "all", label: "Requests", hint: "Sent to this driver" },
  { show: "accepted", label: "Accepted", hint: "Took the trip" },
  { show: "completed", label: "Completed", hint: "Accepted and finished" },
  { show: "cancelled", label: "Cancelled", hint: "After accepting, by anyone" },
  { show: "declined", label: "Declined", hint: "Said no" },
  { show: "ignored", label: "Ignored", hint: "Let the time run out" },
  { show: "closed", label: "Closed", hint: "Ended before they answered" },
  { show: "released", label: "Passed on", hint: "Took another trip or paused" },
  { show: "skipped", label: "Skipped", hint: "Busy or full: never sent" },
];

/** The list's query, without the defaults. */
export function requestsQuery(period: RequestPeriod, show: RequestShow) {
  return { tab: "trips", period: period === DEFAULT_REQUEST_PERIOD ? undefined : period, show: show === "all" ? undefined : show };
}

export const requestsHref = (driverId: string, period: RequestPeriod, show: RequestShow): string => withQuery(`/drivers/${driverId}`, requestsQuery(period, show));

/** "Accepted 60% of the requests they could answer": accepted ÷ (accepted, declined and ignored); null without any. */
export function acceptedLine(c: DriverRequests["counts"]): string | null {
  const answered = c.accepted + c.declined + c.ignored;
  return answered ? `Accepted ${Math.round((c.accepted / answered) * 100)}% of the requests they could answer` : null;
}

const CANCELLED_BY = { DRIVER: "this driver", PASSENGER: "the rider", ADMIN: "an admin", SYSTEM: "the system" } as const;

/** What became of the trip: "Completed", "Cancelled by the rider", "Another driver took it". */
export function tripResult(r: Pick<DriverRequest, "outcome" | "trip" | "cancelled">): { label: string; note: string | null; tone: DispatchTone } {
  if (r.cancelled) return { label: `Cancelled by ${CANCELLED_BY[r.cancelled.by]}`, note: humanize(r.cancelled.code), tone: r.cancelled.by === "DRIVER" ? "error" : "neutral" };
  if (r.trip.isWithOther) return { label: "Another driver took it", note: null, tone: "muted" };
  switch (r.trip.status) {
    case "COMPLETED":
    case "DELIVERED":
      return { label: r.trip.status === "DELIVERED" ? "Delivered" : "Completed", note: null, tone: "success" };
    case "SEARCHING":
      return { label: "Still searching", note: null, tone: "brand" };
    case "NO_DRIVERS":
      return { label: "No driver found", note: null, tone: "warning" };
    case "CANCELLED":
      return { label: "Cancelled", note: null, tone: "neutral" };
    default:
      return { label: humanize(r.trip.status), note: null, tone: "brand" };
  }
}
