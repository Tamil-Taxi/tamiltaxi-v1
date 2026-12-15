// Admin › Analytics: the period filter, changes against the time before, and the steps new people take (unit-tested).
import { formatCount } from "./format";
import type { Analytics, AnalyticsDay, Compared } from "./types";

const DAYS = [7, 30, 90] as const;
const DEFAULT_DAYS = 30;

/** ?days= on the Analytics pages. */
export function parseDays(value: string | undefined): number {
  const days = Number(value);
  return (DAYS as readonly number[]).includes(days) ? days : DEFAULT_DAYS;
}

/** ?days in a link: left out for the default. */
export function daysParam(days: number): number | undefined {
  return days === DEFAULT_DAYS ? undefined : days;
}

export const DAYS_FILTER = {
  name: "days",
  label: "Dates",
  defaultValue: String(DEFAULT_DAYS),
  options: DAYS.map((d) => ({ value: String(d), label: `Last ${d} days` })),
};

/** "+12 vs the 30 days before". */
export function changeText({ now, before }: Compared, days: number, format: (n: number) => string = formatCount): string {
  const diff = now - before;
  if (diff === 0) return `Same as the ${days} days before`;
  return `${diff > 0 ? "+" : "−"}${format(Math.abs(diff))} vs the ${days} days before`;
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

/** Sign-ins that can be compared with the time before: both sides have every sign-in. */
export function canCompareSignIns(a: Pick<Analytics, "signInsCompleteFrom" | "beforeFrom">): boolean {
  return a.signInsCompleteFrom !== null && a.signInsCompleteFrom <= a.beforeFrom;
}

/** Whether the period has days from before every sign-in was kept. */
export function hasPartialSignIns(a: Pick<Analytics, "signInsCompleteFrom" | "from">): boolean {
  return a.signInsCompleteFrom === null || a.signInsCompleteFrom > a.from;
}

/** Whether any of [keys] has something on any day (else the chart is an empty state). */
export function hasAny(daily: readonly AnalyticsDay[], keys: readonly Exclude<keyof AnalyticsDay, "date">[]): boolean {
  return daily.some((d) => keys.some((k) => d[k] > 0));
}
