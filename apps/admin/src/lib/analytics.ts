// Admin › Analytics: the period filter, changes against the time before, growth and the steps new people take (unit-tested).
import { formatCount, formatDayMonth } from "./format";
import type { Analytics, AnalyticsBucket, AppGrowth, CityTrips, Compared } from "./types";

const DAY_MS = 86_400_000;
const IST_MS = 19_800_000;
/** The API's longest period: a year, leap day included. */
const MAX_DAYS = 366;

export const PERIODS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "custom", label: "Pick dates" },
] as const;

export type PeriodKey = (typeof PERIODS)[number]["value"];

/** The days an Analytics page covers: IST dates, both included. */
export interface Period {
  readonly key: PeriodKey;
  readonly from: string;
  readonly to: string;
  readonly days: number;
  readonly endsToday: boolean;
}

/** The IST date ("2026-12-15") of an instant. */
export function istDate(at: Date): string {
  return new Date(at.getTime() + IST_MS).toISOString().slice(0, 10);
}

function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

function daysFrom(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function isDay(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const at = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(at) && new Date(at).toISOString().slice(0, 10) === value;
}

/**
 * ?period (default today) and, for "custom", ?from&to. Picked dates the wrong way round are swapped, kept to today
 * at the latest and to a year at most; a missing or broken one falls back to today.
 */
export function parsePeriod(q: { period?: string; from?: string; to?: string }, now = new Date()): Period {
  const today = istDate(now);
  const key: PeriodKey = PERIODS.find((p) => p.value === q.period)?.value ?? "today";
  const monthStart = `${today.slice(0, 8)}01`;
  const lastMonthEnd = addDays(monthStart, -1);
  const ranges: Record<PeriodKey, () => [string, string]> = {
    today: () => [today, today],
    yesterday: () => [addDays(today, -1), addDays(today, -1)],
    "7d": () => [addDays(today, -6), today],
    "30d": () => [addDays(today, -29), today],
    "90d": () => [addDays(today, -89), today],
    month: () => [monthStart, today],
    "last-month": () => [`${lastMonthEnd.slice(0, 8)}01`, lastMonthEnd],
    custom: () => {
      const a = isDay(q.from) && q.from < today ? q.from : today;
      const b = isDay(q.to) && q.to < today ? q.to : today;
      const [first, last] = a <= b ? [a, b] : [b, a];
      return [daysFrom(first, last) < MAX_DAYS ? first : addDays(last, -(MAX_DAYS - 1)), last];
    },
  };
  const [from, to] = ranges[key]();
  return { key, from, to, days: daysFrom(from, to) + 1, endsToday: to === today };
}

/** "15 Dec 2026", "9–15 Dec 2026", "28 Nov – 4 Dec 2026", "28 Dec 2025 – 3 Jan 2026". */
export function rangeText(from: string, to: string): string {
  const year = (day: string) => day.slice(0, 4);
  if (from === to) return `${formatDayMonth(to)} ${year(to)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))}–${formatDayMonth(to)} ${year(to)}`;
  if (year(from) === year(to)) return `${formatDayMonth(from)} – ${formatDayMonth(to)} ${year(to)}`;
  return `${formatDayMonth(from)} ${year(from)} – ${formatDayMonth(to)} ${year(to)}`;
}

/** "Today, 15 Dec 2026"; picked dates show only the dates. */
export function periodText(p: Period): string {
  const dates = rangeText(p.from, p.to);
  return p.key === "custom" ? dates : `${PERIODS.find((x) => x.value === p.key)!.label}, ${dates}`;
}

/** What each total is compared with: as many days before, up to the same time of day for a period up to today. */
export function comparedWith(p: Pick<Period, "days" | "endsToday">): string {
  if (p.days === 1) return p.endsToday ? "yesterday by this time" : "the day before";
  return `the ${p.days} days before`;
}

/** "+12 vs yesterday by this time". */
export function changeText({ now, before }: Compared, against: string, format: (n: number) => string = formatCount): string {
  const diff = now - before;
  if (diff === 0) return `Same as ${against}`;
  return `${diff > 0 ? "+" : "−"}${format(Math.abs(diff))} vs ${against}`;
}

/** How much an app's users grew: "+12 (+1.2%) from 1,002". */
export function growthText(g: AppGrowth): string {
  if (g.new.now === 0) return "No new users in this time";
  if (g.totalAtStart === 0) return `All ${formatCount(g.new.now)} new in this time`;
  const pct = (g.new.now / g.totalAtStart) * 100;
  return `+${formatCount(g.new.now)} (+${pct >= 10 ? Math.round(pct) : Math.round(pct * 10) / 10}%) from ${formatCount(g.totalAtStart)}`;
}

/** A chart or table label: "9 am" for an hour, "15 Dec" for a day. */
export function bucketLabel(start: string, unit: Analytics["unit"]): string {
  const at = new Date(start);
  if (unit === "day") return formatDayMonth(istDate(at));
  const hour = new Date(at.getTime() + IST_MS).getUTCHours();
  return `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
}

/** Part of a whole in whole percent (0 of nothing). */
export function share(part: number, whole: number): number {
  return whole ? Math.round((part / whole) * 100) : 0;
}

export interface Step {
  readonly label: string;
  readonly count: number;
}

export function riderSteps(s: Analytics["riderSteps"]): Step[] {
  return [
    { label: "Signed in", count: s.signedIn },
    { label: "Entered their name", count: s.named },
    { label: "Booked a trip", count: s.booked },
    { label: "Completed a trip", count: s.completed },
    { label: "Completed a second trip", count: s.repeated },
  ];
}

export function driverSteps(s: Analytics["driverSteps"]): Step[] {
  return [
    { label: "Signed in", count: s.signedIn },
    { label: "Registered a vehicle", count: s.registered },
    { label: "Uploaded all documents", count: s.documents },
    { label: "Approved", count: s.approved },
    { label: "Completed a trip", count: s.completed },
  ];
}

/** The step most people stopped before (the earlier one on a tie); null when nobody stopped. */
export function biggestDrop(steps: readonly Step[]): { label: string; lost: number } | null {
  let worst: { label: string; lost: number } | null = null;
  for (let i = 1; i < steps.length; i++) {
    const lost = steps[i - 1].count - steps[i].count;
    if (lost > (worst?.lost ?? 0)) worst = { label: steps[i].label, lost };
  }
  return worst;
}

/** What a chart draws: some of the numbers of each hour or day. */
export type ChartBucket = Pick<AnalyticsBucket, "start"> & Partial<AnalyticsBucket>;

/** ?city of a row: its ID, "outside" for pickups outside every service area. */
export function cityKey(c: Pick<CityTrips, "id">): string {
  return c.id ?? "outside";
}

/** /analytics with the period kept and [city] picked. */
export function cityHref(p: Period, city: string): string {
  const params = new URLSearchParams();
  if (p.key !== "today") params.set("period", p.key);
  if (p.key === "custom") {
    params.set("from", p.from);
    params.set("to", p.to);
  }
  params.set("city", city);
  return `/analytics?${params}`;
}

/** Whether any of [keys] has something in any hour or day (else the chart is an empty state). */
export function hasAny(buckets: readonly ChartBucket[], keys: readonly Exclude<keyof AnalyticsBucket, "start">[]): boolean {
  return buckets.some((b) => keys.some((k) => (b[k] ?? 0) > 0));
}
