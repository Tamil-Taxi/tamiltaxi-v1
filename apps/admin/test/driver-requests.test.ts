import { describe, expect, it } from "vitest";

import { acceptedLine, requestsHref, tripResult } from "@/lib/driver-requests";
import type { DriverRequest } from "@/lib/types";

const trip = (over: Partial<DriverRequest["trip"]> = {}): DriverRequest["trip"] => ({
  id: "t1",
  kind: "RIDE",
  vehicleKind: "SCOOTY",
  status: "COMPLETED",
  pickupName: "A",
  dropName: "B",
  fareTotal: 58,
  isWithOther: false,
  ...over,
});

describe("driver requests", () => {
  it("links to a filtered list, leaving the defaults out", () => {
    expect(requestsHref("d1", "month", "all")).toBe("/drivers/d1?tab=trips");
    expect(requestsHref("d1", "week", "declined")).toBe("/drivers/d1?tab=trips&period=week&show=declined");
  });

  it("rates only the requests the driver could answer", () => {
    const none = { all: 0, accepted: 0, completed: 0, cancelled: 0, declined: 0, ignored: 0, closed: 0, released: 0, skipped: 0 };
    expect(acceptedLine({ ...none, all: 9, accepted: 3, declined: 1, ignored: 1, closed: 4 })).toBe("Accepted 60% of the requests they could answer");
    expect(acceptedLine({ ...none, all: 2, closed: 2 })).toBeNull();
  });

  it("says what became of the trip for this driver", () => {
    expect(tripResult({ outcome: "ACCEPTED", trip: trip(), cancelled: null })).toMatchObject({ label: "Completed", tone: "success" });
    // They dropped it and another driver finished it: their cancel is what counts here.
    expect(tripResult({ outcome: "ACCEPTED", trip: trip({ isWithOther: true }), cancelled: { by: "DRIVER", code: "OTHER" } })).toEqual({ label: "Cancelled by this driver", note: "Other", tone: "error" });
    expect(tripResult({ outcome: "CLOSED", trip: trip({ isWithOther: true }), cancelled: null }).label).toBe("Another driver took it");
    expect(tripResult({ outcome: "TIMED_OUT", trip: trip({ status: "NO_DRIVERS" }), cancelled: null }).label).toBe("No driver found");
    expect(tripResult({ outcome: null, trip: trip({ status: "SEARCHING" }), cancelled: null }).label).toBe("Still searching");
  });
});
