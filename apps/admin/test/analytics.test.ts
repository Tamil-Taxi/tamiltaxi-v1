import { describe, expect, it } from "vitest";

import { biggestDrop, canCompareSignIns, changeText, daysParam, hasPartialSignIns, parseDays, riderSteps, share } from "@/lib/analytics";
import { formatDayMonth, formatInr } from "@/lib/format";

describe("analytics period", () => {
  it("takes 7, 30 or 90 days, else 30", () => {
    expect([parseDays("7"), parseDays("90"), parseDays(undefined), parseDays("5")]).toEqual([7, 90, 30, 30]);
    expect([daysParam(7), daysParam(30)]).toEqual([7, undefined]);
  });

  it("labels days over weeks with their month", () => {
    expect(formatDayMonth("2026-12-05")).toBe("5 Dec");
  });
});

describe("changeText", () => {
  it("says how much more or less than the time before", () => {
    expect(changeText({ now: 20, before: 8 }, 30)).toBe("+12 vs the 30 days before");
    expect(changeText({ now: 500, before: 1920 }, 7, formatInr)).toBe("−₹1,420 vs the 7 days before");
    expect(changeText({ now: 3, before: 3 }, 7)).toBe("Same as the 7 days before");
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

describe("sign-ins kept before every one was counted", () => {
  const period = { beforeFrom: "2026-10-17T18:30:00.000Z", from: "2026-11-15T18:30:00.000Z" };

  it("marks days from before, and compares only once both sides are complete", () => {
    expect(hasPartialSignIns({ ...period, signInsCompleteFrom: "2026-12-15T10:00:00.000Z" })).toBe(true);
    expect(hasPartialSignIns({ ...period, signInsCompleteFrom: null })).toBe(true);
    expect(hasPartialSignIns({ ...period, signInsCompleteFrom: "2026-11-01T10:00:00.000Z" })).toBe(false);
    expect(canCompareSignIns({ ...period, signInsCompleteFrom: "2026-11-01T10:00:00.000Z" })).toBe(false);
    expect(canCompareSignIns({ ...period, signInsCompleteFrom: "2026-10-01T10:00:00.000Z" })).toBe(true);
    expect(canCompareSignIns({ ...period, signInsCompleteFrom: null })).toBe(false);
  });
});
