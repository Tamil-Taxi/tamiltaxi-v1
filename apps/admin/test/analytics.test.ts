import { describe, expect, it } from "vitest";

import { biggestDrop, bucketLabel, changeText, cityHref, comparedWith, growthText, parsePeriod, periodText, rangeText, riderSteps, share } from "@/lib/analytics";
import { formatInr } from "@/lib/format";

// 21:00 IST on 15 Dec 2026 (still the 15th in UTC too), and 00:30 IST on 16 Dec (the 15th in UTC).
const now = new Date("2026-12-15T15:30:00.000Z");
const justAfterMidnight = new Date("2026-12-15T19:00:00.000Z");
const dates = (q: Parameters<typeof parsePeriod>[0], at = now) => {
  const p = parsePeriod(q, at);
  return [p.key, p.from, p.to, p.days];
};

describe("analytics period", () => {
  it("is today unless another is picked, in India time", () => {
    expect(dates({})).toEqual(["today", "2026-12-15", "2026-12-15", 1]);
    expect(dates({ period: "nonsense" })).toEqual(["today", "2026-12-15", "2026-12-15", 1]);
    expect(dates({}, justAfterMidnight)).toEqual(["today", "2026-12-16", "2026-12-16", 1]);
  });

  it("turns each choice into days, today included", () => {
    expect(dates({ period: "yesterday" })).toEqual(["yesterday", "2026-12-14", "2026-12-14", 1]);
    expect(dates({ period: "7d" })).toEqual(["7d", "2026-12-09", "2026-12-15", 7]);
    expect(dates({ period: "30d" })).toEqual(["30d", "2026-11-16", "2026-12-15", 30]);
    expect(dates({ period: "90d" })).toEqual(["90d", "2026-09-17", "2026-12-15", 90]);
    expect(dates({ period: "month" })).toEqual(["month", "2026-12-01", "2026-12-15", 15]);
    expect(dates({ period: "last-month" })).toEqual(["last-month", "2026-11-01", "2026-11-30", 30]);
    expect(dates({ period: "last-month" }, new Date("2027-01-10T10:00:00.000Z"))).toEqual(["last-month", "2026-12-01", "2026-12-31", 31]);
  });

  it("keeps picked dates in order, up to today and within a year", () => {
    expect(dates({ period: "custom", from: "2026-12-01", to: "2026-12-10" })).toEqual(["custom", "2026-12-01", "2026-12-10", 10]);
    expect(dates({ period: "custom", from: "2026-12-10", to: "2026-12-01" })).toEqual(["custom", "2026-12-01", "2026-12-10", 10]);
    expect(dates({ period: "custom", from: "2026-12-10", to: "2027-01-05" })).toEqual(["custom", "2026-12-10", "2026-12-15", 6]);
    expect(dates({ period: "custom", from: "2024-01-01", to: "2026-12-15" })).toEqual(["custom", "2025-12-15", "2026-12-15", 366]);
    expect(dates({ period: "custom", from: "2026-02-30", to: "nope" })).toEqual(["custom", "2026-12-15", "2026-12-15", 1]);
  });

  it("names the period and what it is compared with", () => {
    expect(periodText(parsePeriod({}, now))).toBe("Today, 15 Dec 2026");
    expect(periodText(parsePeriod({ period: "7d" }, now))).toBe("Last 7 days, 9–15 Dec 2026");
    expect(periodText(parsePeriod({ period: "custom", from: "2026-11-28", to: "2026-12-04" }, now))).toBe("28 Nov – 4 Dec 2026");
    expect(rangeText("2025-12-28", "2026-01-03")).toBe("28 Dec 2025 – 3 Jan 2026");
    expect(comparedWith({ days: 1, endsToday: true })).toBe("yesterday by this time");
    expect(comparedWith({ days: 1, endsToday: false })).toBe("the day before");
    expect(comparedWith({ days: 30, endsToday: true })).toBe("the 30 days before");
  });

  it("keeps the period when a city is picked", () => {
    expect(cityHref(parsePeriod({}, now), "salem")).toBe("/analytics?city=salem");
    expect(cityHref(parsePeriod({ period: "7d" }, now), "salem")).toBe("/analytics?period=7d&city=salem");
    expect(cityHref(parsePeriod({ period: "custom", from: "2026-12-01", to: "2026-12-10" }, now), "outside")).toBe(
      "/analytics?period=custom&from=2026-12-01&to=2026-12-10&city=outside",
    );
  });

  it("labels hours and days in India time", () => {
    expect(bucketLabel("2026-12-14T18:30:00.000Z", "hour")).toBe("12 am");
    expect(bucketLabel("2026-12-15T03:30:00.000Z", "hour")).toBe("9 am");
    expect(bucketLabel("2026-12-15T13:30:00.000Z", "hour")).toBe("7 pm");
    expect(bucketLabel("2026-12-04T18:30:00.000Z", "day")).toBe("5 Dec");
  });
});

describe("changes and growth", () => {
  it("says how much more or less than the time before", () => {
    expect(changeText({ now: 20, before: 8 }, "yesterday by this time")).toBe("+12 vs yesterday by this time");
    expect(changeText({ now: 500, before: 1920 }, "the 7 days before", formatInr)).toBe("−₹1,420 vs the 7 days before");
    expect(changeText({ now: 3, before: 3 }, "the day before")).toBe("Same as the day before");
  });

  it("says how much the users grew", () => {
    expect(growthText({ new: { now: 12, before: 0 }, total: 1014, totalAtStart: 1002 })).toBe("+12 (+1.2%) from 1,002");
    expect(growthText({ new: { now: 30, before: 0 }, total: 130, totalAtStart: 100 })).toBe("+30 (+30%) from 100");
    expect(growthText({ new: { now: 0, before: 4 }, total: 100, totalAtStart: 100 })).toBe("No new users in this time");
    expect(growthText({ new: { now: 5, before: 0 }, total: 5, totalAtStart: 0 })).toBe("All 5 new in this time");
  });
});

describe("steps", () => {
  it("finds where most new people stop", () => {
    const steps = riderSteps({ signedIn: 40, named: 31, booked: 12, completed: 10, repeated: 4 });
    expect(biggestDrop(steps)).toEqual({ label: "Booked a trip", lost: 19 });
    expect(biggestDrop(riderSteps({ signedIn: 2, named: 2, booked: 2, completed: 2, repeated: 2 }))).toBeNull();
    expect(share(12, 40)).toBe(30);
    expect(share(0, 0)).toBe(0);
  });
});
