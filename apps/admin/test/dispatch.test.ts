import { describe, expect, it } from "vitest";

import {
  dispatchBatches,
  dispatchFigures,
  dispatchHeadline,
  formatClock,
  formatSeconds,
  foundLine,
  isWithDriver,
  leftOutLine,
  offerOutcome,
  pickupLine,
  repeatLine,
  sinceStart,
  tallyLine,
} from "@/lib/dispatch";
import type { DispatchLog, DispatchOffer, DispatchSearch, TripStatus } from "@/lib/types";

/** 9:41:[s] pm IST on 11 Dec 2026. */
const at = (s: number): string => new Date(Date.UTC(2026, 11, 11, 16, 11, s)).toISOString();

const search = (over: Partial<DispatchSearch> = {}): DispatchSearch => ({
  id: "s1",
  at: at(0),
  lastAt: at(0),
  repeats: 1,
  radiusKm: 5,
  inRange: 3,
  eligible: 2,
  ...over,
});

const offer = (over: Partial<DispatchOffer> = {}): DispatchOffer => ({
  id: "o1",
  driver: { id: "d1", name: "Karthik", phone: "+919000000002", plate: "TN 37 AB 1234", vehicleKind: "AUTO" },
  byAdmin: null,
  pickupKm: 1.24,
  pickupEtaMin: 4,
  offeredAt: at(2),
  outcome: null,
  answeredAt: null,
  answerSeconds: null,
  ...over,
});

const NONE = { ACCEPTED: 0, DECLINED: 0, TIMED_OUT: 0, RELEASED: 0, CLOSED: 0, SKIPPED_BUSY: 0, SKIPPED_FULL: 0, OPEN: 0 };

function log(over: Partial<DispatchLog["summary"]> = {}, rows: Partial<Pick<DispatchLog, "searches" | "offers">> = {}): DispatchLog {
  return {
    searches: rows.searches ?? [search()],
    offers: rows.offers ?? [offer()],
    summary: { firstSearchAt: at(0), acceptedAt: null, waitSeconds: null, searchRounds: 1, offersSent: 1, byOutcome: NONE, ...over },
  };
}

describe("dispatch log wording", () => {
  it("formats seconds and clock times", () => {
    expect(formatSeconds(24)).toBe("24 s");
    expect(formatSeconds(90)).toBe("1 min 30 s");
    expect(formatSeconds(120)).toBe("2 min");
    expect(formatSeconds(3900)).toBe("1 h 5 min");
    expect(formatClock(at(31))).toBe("9:41:31 pm");
  });

  it("heads the card with how the search went", () => {
    expect(dispatchHeadline(log({ acceptedAt: at(24), waitSeconds: 24 }), "COMPLETED")).toEqual({ text: "Driver found in 24 s", tone: "success" });
    expect(dispatchHeadline(log({ searchRounds: 12, offersSent: 3, waitSeconds: 90 }), "NO_DRIVERS")).toEqual({ text: "No driver: 12 searches, 3 offers in 1 min 30 s", tone: "warning" });
    expect(dispatchHeadline(log({ searchRounds: 1, offersSent: 1 }), "SEARCHING")).toEqual({ text: "Searching: 1 search, 1 offer so far", tone: "brand" });
    // A trip sent back to searching after a driver dropped it reads as searching, not "found".
    expect(dispatchHeadline(log({ acceptedAt: at(24), waitSeconds: 24, searchRounds: 3, offersSent: 2 }), "SEARCHING")?.text).toBe("Searching: 3 searches, 2 offers so far");
    expect(dispatchHeadline(log({}, { searches: [], offers: [] }), "COMPLETED")).toBeNull();
    // No accept logged, but a driver has the trip; the rider cancelled before any driver took it.
    expect(dispatchHeadline(log({ searchRounds: 2, offersSent: 1, waitSeconds: 9 }), "DRIVER_ARRIVED")).toEqual({ text: "Driver found", tone: "success" });
    expect(dispatchHeadline(log({ searchRounds: 2, offersSent: 1, waitSeconds: 9 }), "CANCELLED")).toEqual({ text: "Cancelled while searching: 2 searches, 1 offer in 9 s", tone: "neutral" });
  });

  it("words what a batch found, who was left out and why, and its repeats", () => {
    expect(foundLine(search())).toBe("3 free drivers in range, 2 could take it");
    expect(foundLine(search({ inRange: 1, eligible: 0 }))).toBe("1 free driver in range, none could take it");
    expect(foundLine(search({ inRange: 0, eligible: 0 }))).toBe("No free driver in range");
    expect(leftOutLine(search({ inRange: 6, eligible: 1, saidNo: 1, paused: 1, ownAccount: 1, prefsMismatch: 2 }))).toBe(
      "Left out: 1 said no or dropped this trip, 1 paused, the rider's own driver account, 2 by their booking preferences",
    );
    // Logged before the reasons were kept.
    expect(leftOutLine(search({ saidNo: null }))).toBe("Left out: 1 driver");
    expect(leftOutLine(search({ inRange: 2 }))).toBeNull();
    expect(repeatLine(search())).toBeNull();
    expect(repeatLine(search({ repeats: 7, lastAt: at(31) }))).toBe("Ran 7 times, last at 9:41:31 pm");
  });

  it("words each outcome with the seconds it took", () => {
    expect(offerOutcome(offer({ outcome: "ACCEPTED", answerSeconds: 6 })).label).toBe("Accepted after 6 s");
    expect(offerOutcome(offer({ outcome: "DECLINED", answerSeconds: 4 }))).toMatchObject({ label: "Declined after 4 s", tone: "error" });
    expect(offerOutcome(offer({ outcome: "TIMED_OUT", answerSeconds: 15 })).label).toBe("No answer in 15 s");
    expect(offerOutcome(offer({ outcome: "CLOSED", answerSeconds: 8 })).label).toBe("Closed after 8 s");
    expect(offerOutcome(offer({ outcome: "SKIPPED_BUSY" }))).toMatchObject({ label: "Skipped: on a trip", tone: "muted" });
    expect(offerOutcome(offer())).toMatchObject({ label: "Waiting for an answer", tone: "brand" });
  });

  it("shows the distance to the pickup only when known", () => {
    expect(pickupLine(offer())).toBe("1.2 km · 4 min to the pickup");
    expect(pickupLine(offer({ pickupEtaMin: null }))).toBe("1.2 km to the pickup");
    expect(pickupLine(offer({ pickupKm: null, pickupEtaMin: null }))).toBeNull();
  });

  it("puts each offer under the search it came from, counting requests to the same driver", () => {
    const other = { ...offer().driver, id: "d2", name: "Dhivagar" };
    const batches = dispatchBatches({
      searches: [search({ id: "s2", at: at(36) }), search({ id: "s1", at: at(0) })],
      offers: [
        offer({ id: "o4", driver: other, offeredAt: at(36), outcome: "CLOSED", answeredAt: at(42) }),
        offer({ id: "o3", offeredAt: at(36), outcome: "ACCEPTED", answeredAt: at(42) }),
        offer({ id: "o1", offeredAt: at(0), outcome: "TIMED_OUT", answeredAt: at(30) }),
        offer({ id: "o2", driver: other, offeredAt: at(1), outcome: "SKIPPED_BUSY" }),
      ],
    });
    expect(batches.map((b) => [b.search?.id, b.offers.map((o) => [o.offer.id, o.attempt, o.takenBy])])).toEqual([
      ["s1", [["o1", 1, null], ["o2", null, null]]],
      ["s2", [["o4", 1, "Karthik"], ["o3", 2, null]]],
    ]);
  });

  it("keeps offers logged before any search, and doesn't name a taker for offers closed otherwise", () => {
    const [early, first] = dispatchBatches({ searches: [search({ at: at(10) })], offers: [offer({ outcome: "CLOSED", answeredAt: at(9) })] });
    expect(early).toMatchObject({ search: null, offers: [{ takenBy: null }] });
    expect(first.offers).toEqual([]);
  });

  it("tallies a batch and sums up the search", () => {
    expect(tallyLine([offer({ outcome: "CLOSED" }), offer({ outcome: "ACCEPTED" })])).toBe("1 accepted · 1 closed");
    expect(tallyLine([])).toBe("No request sent");
    const figures = dispatchFigures(
      log({ acceptedAt: at(42), waitSeconds: 42, searchRounds: 4 }, { searches: [search({ radiusKm: 5.2 }), search({ radiusKm: 13.2, repeats: 3 })], offers: [offer(), offer(), offer({ outcome: "SKIPPED_BUSY" })] }),
    );
    expect(figures.map((f) => [f.value, f.note])).toEqual([["42 s", null], ["2", "4 searches in all"], ["13.2 km", "Widened from 5.2 km"], ["2", "To 1 driver"]]);
    expect(dispatchFigures(log({}, { searches: [] }))[2]).toMatchObject({ value: "-", note: null });
    expect(sinceStart(log(), at(36))).toBe("+36 s");
    expect(sinceStart(log(), at(0))).toBeNull();
  });
});

describe("isWithDriver", () => {
  it("is true only while a driver is on the trip", () => {
    expect(["DRIVER_ASSIGNED", "DRIVER_ARRIVED", "IN_PROGRESS", "PICKED_UP"].every((s) => isWithDriver(s as TripStatus))).toBe(true);
    expect(["SCHEDULED", "SEARCHING", "NO_DRIVERS", "COMPLETED", "DELIVERED", "CANCELLED"].some((s) => isWithDriver(s as TripStatus))).toBe(false);
  });
});
