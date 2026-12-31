// Settings tabs, by use case: each tab a page (/settings, /settings/dispatch, …) with its sections. Settings › Apps is
// its own page (app-releases.ts); reminder keys live on Engage › Automations. Pure data shared by the pages, the form
// and the tests.

import {
  BanknoteIcon,
  ClockIcon,
  GaugeIcon,
  HourglassIcon,
  LifeBuoyIcon,
  ListOrderedIcon,
  MapPinCheckIcon,
  MoonIcon,
  PuzzleIcon,
  RadarIcon,
  ShieldCheckIcon,
  TimerIcon,
  TrendingUpIcon,
  UserCheckIcon,
  UserXIcon,
  type LucideIcon,
} from "lucide-react";

import type { FieldDef } from "@/components/settings/settings-kit";

export interface SettingsSection {
  readonly title: string;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly fields: readonly FieldDef[];
}

export interface SettingsTab {
  /** Path segment after /settings ("" for the first tab, /settings itself). */
  readonly slug: string;
  readonly href: string;
  readonly label: string;
  /** One line under the page title. */
  readonly summary: string;
  readonly sections: readonly SettingsSection[];
}

const FARES: SettingsTab = {
  slug: "",
  href: "/settings",
  label: "Fares & fees",
  summary: "What riders pay on top of each city's fares: surge, peak and night fares, waiting and cancellation.",
  sections: [
    {
      title: "Surge",
      icon: TrendingUpIcon,
      description:
        "Live surge per res-7 hexagon: ratio = bookings ÷ free drivers over the demand window; multiplier = 1 + sensitivity × (ratio − 1), smoothed across neighbouring hexes, rounded down to 0.05 and capped by the maximum.",
      fields: [
        { key: "dynamicSurgeEnabled", label: "Dynamic surge", hint: "Off = only the current multiplier and surge zones apply" },
        { key: "surgeSensitivity", label: "Sensitivity", hint: "How fast prices rise with demand (0.1 = +0.1× per extra booking per driver)", step: "0.01" },
        { key: "demandWindowMin", label: "Demand window", hint: "Minutes of bookings counted as current demand", step: "1", suffix: "min" },
        { key: "surgeMinRequests", label: "Minimum bookings", hint: "No surge in a hexagon below this many bookings", step: "1" },
        { key: "maxMultiplier", label: "Maximum multiplier", hint: "Hard cap, surge zones included", step: "0.05", suffix: "×" },
      ],
    },
    {
      title: "Peak & night fares",
      icon: MoonIcon,
      description:
        "A platform-wide peak multiplier for busy times, and the night fares: the Government one for Auto and Parcel on Auto, and one for rides and parcels on a Bike or Scooty. A night fare replaces any peak.",
      fields: [
        { key: "currentMultiplier", label: "Current multiplier", hint: "Platform-wide base multiplier (\"Peak time\")", step: "0.05", suffix: "×" },
        { key: "autoNightMultiplier", label: "Auto night fare", hint: "Government night fare for Auto and Parcel on Auto: the whole fare × this, instead of any peak (1.0 = off)", step: "0.05", suffix: "×" },
        { key: "autoNightStartHour", label: "Auto night starts", hint: "Hour in IST, by booking time (22 = 10 pm)", step: "1", suffix: "h" },
        { key: "autoNightEndHour", label: "Auto night ends", hint: "Hour in IST (5 = 5 am)", step: "1", suffix: "h" },
        { key: "bikeNightMultiplier", label: "Bike night fare", hint: "Rides and parcels on a Bike or Scooty at night: the ride × this, instead of any peak (1.33 = ₹20 a km for ₹15, at least ₹60; 1.0 = off)", step: "0.01", suffix: "×" },
        { key: "bikeNightStartHour", label: "Bike night starts", hint: "Hour in IST, by booking time (22 = 10 pm)", step: "1", suffix: "h" },
        { key: "bikeNightEndHour", label: "Bike night ends", hint: "Hour in IST (6 = 6 am)", step: "1", suffix: "h" },
      ],
    },
    {
      title: "Waiting charge",
      icon: HourglassIcon,
      description:
        "After the driver marks Arrived, the first minutes are free; then every started minute until the ride starts costs the vehicle's waiting rate (Cities › Fares), up to the cap. Charged at start as its own fare line, never surged. Rides and parcels.",
      fields: [
        { key: "freeWaitMin", label: "Free waiting", hint: "Minutes after Arrived with no charge", step: "1", suffix: "min" },
        { key: "waitMaxCharge", label: "Waiting cap", hint: "Most a trip can be charged for waiting (0 = no waiting charge)", step: "5", suffix: "₹" },
      ],
    },
    {
      title: "Cancellation fee",
      icon: BanknoteIcon,
      description:
        "Off by default (policy not decided). On: a passenger who cancels after the driver arrived and waited the free minutes owes this fee to that driver; it is added to their next completed ride as \"Previous cancellation fee\" and that ride's driver collects it in cash. No settlement between drivers: Trips › Cancellation fees shows who it was owed to.",
      fields: [
        { key: "cancellationFeeEnabled", label: "Cancellation fee", hint: "Off = nobody is charged for cancelling" },
        { key: "cancellationFee", label: "Fee", hint: "Per late cancellation", step: "5", suffix: "₹" },
      ],
    },
  ],
};

const DISPATCH: SettingsTab = {
  slug: "dispatch",
  href: "/settings/dispatch",
  label: "Dispatch",
  summary: "How a booking finds its driver: where to look, who is asked first and for how long.",
  sections: [
    {
      title: "Search & offers",
      icon: RadarIcon,
      description:
        "Bookings are collected for the batch window and assigned together. The search starts at the search radius around the pickup (H3 rings) and widens to the maximum while nobody accepts; drivers are asked in order of ETA.",
      fields: [
        { key: "batchWindowMs", label: "Batch window", hint: "Bookings collected, then assigned together", step: "100", suffix: "ms" },
        { key: "searchRadiusKm", label: "Search radius", hint: "Around the pickup when the search starts", step: "0.5", suffix: "km" },
        { key: "maxSearchRadiusKm", label: "Maximum search radius", hint: "Widens up to this while nobody accepts", step: "0.5", suffix: "km" },
        { key: "searchExpandSeconds", label: "Widen over", hint: "Seconds from the start radius to the maximum (0 = at once)", step: "5", suffix: "s" },
        { key: "offerSeconds", label: "Offer time", hint: "Seconds each driver has to accept", step: "1", suffix: "s" },
        { key: "offerFanOut", label: "Drivers asked at once", hint: "Each request goes to this many drivers together; the first to accept gets it (1 = one at a time)", step: "1" },
        { key: "maxOpenOffers", label: "Open requests per driver", hint: "Stacked on the driver's request screen; taking one releases the rest (1 = one at a time)", step: "1" },
        { key: "maxCandidates", label: "Drivers per booking", hint: "Offered in order of ETA before \"No drivers\"", step: "1" },
        { key: "maxReassigns", label: "Reassigns per trip", hint: "A driver cancel before pickup finds another driver this many times, then cancels the trip", step: "1" },
        { key: "scheduledDispatchLeadMin", label: "Rides for later: search from", hint: "Minutes before the pickup time that a ride booked for later (rental, outstation) starts looking for a driver", step: "5", suffix: "min" },
      ],
    },
    {
      title: "Driver ETA",
      icon: GaugeIcon,
      description:
        "The time to the pickup that drivers are ranked by: Google Routes (cached per hex pair) when Road ETA is on, learned hex-to-hex speeds once a pair has enough trips, otherwise an estimate. Choose a ride's \"3 min away\" asks Google only when Road ETA on Choose a ride is on too.",
      fields: [
        { key: "useRoadEta", label: "Road ETA", hint: "Rank drivers by Google Routes ETA (cached per hex pair); off = estimate everywhere" },
        { key: "useRoadEtaQuotes", label: "Road ETA on Choose a ride", hint: "Google Routes ETA for \"3 min away\" on every fare search too (about ₹0.66 a search); off = learned speed or estimate, free" },
        { key: "historicalEtaMinTrips", label: "Learned ETA after", hint: "Use learned hex-to-hex speeds once a pair has this many trips (0 = off)", step: "1", suffix: "trips" },
      ],
    },
    {
      title: "Driver ranking",
      icon: ListOrderedIcon,
      description:
        "Who is offered a trip first: road ETA × (1 + ignored weight × share of offers not accepted + cancel weight × share of accepted rides cancelled by the driver's fault), minus an idle bonus for drivers waiting long since their last trip or going online. Offers over the last 7 days; drivers with fewer offers than Judge after are neutral. The record adds at most Most penalty (0.5 = ETA × 1.5), so riders never wait much longer for a nearer bad driver to be skipped. Off = plain ETA.",
      fields: [
        { key: "rankEnabled", label: "Rank by record", hint: "Off = nearest driver (ETA) first" },
        { key: "rankWeightAccept", label: "Ignored-offer weight", hint: "0.5: never accepting = ETA × 1.5", step: "0.1", suffix: "×" },
        { key: "rankWeightCancel", label: "Cancel weight", hint: "1.0: cancelling every ride = ETA × 2", step: "0.1", suffix: "×" },
        { key: "rankMaxPenalty", label: "Most penalty", hint: "Cap on both weights: 0.5 = at most ETA × 1.5", step: "0.1", suffix: "×" },
        { key: "rankIdleMaxBoost", label: "Idle bonus", hint: "Most taken off the ETA (0.15 = 15 %)", step: "0.05", suffix: "×" },
        { key: "rankIdleFullMin", label: "Full idle bonus after", hint: "Minutes waiting", step: "1", suffix: "min" },
        { key: "rankMinOffers", label: "Judge after", hint: "Offers in 7 days before the record counts", step: "1", suffix: "offers" },
      ],
    },
  ],
};

const TRIPS: SettingsTab = {
  slug: "trips",
  href: "/settings/trips",
  label: "Trips",
  summary: "Rules once a driver has accepted: arriving, waiting for the rider, and trips that stall or run long.",
  sections: [
    {
      title: "Arrival & drop",
      icon: MapPinCheckIcon,
      description:
        "How close to the pickup or the drop the driver must be to mark Arrived or end the trip without giving a reason, and how long they wait for a rider who doesn't come.",
      fields: [
        { key: "arrivalRadiusM", label: "Arrived within", hint: "Farther from the pickup, the driver must give a reason to mark Arrived", step: "10", suffix: "m" },
        { key: "dropRadiusM", label: "End trip within", hint: "Farther from the drop, the driver must give a reason to end the trip", step: "10", suffix: "m" },
        { key: "noShowWaitMin", label: "No-show wait", hint: "Minutes at the pickup before the driver may cancel as \"Passenger didn't come\" (no fault)", step: "1", suffix: "min" },
      ],
    },
    {
      title: "Driver not moving",
      icon: TimerIcon,
      description:
        "Durable timers per trip. First check after max(minimum, factor × pickup ETA); a driver who hasn't got closer is nudged, and on the second failed check the ride goes to another driver. Accepted trips not started by the hard cap are cancelled.",
      fields: [
        { key: "notMovingMinMin", label: "First check after", hint: "At least this many minutes after accept", step: "1", suffix: "min" },
        { key: "notMovingEtaFactor", label: "× pickup ETA", hint: "First check at this × the pickup ETA, if later", step: "0.1", suffix: "×" },
        { key: "notMovingMinProgressM", label: "Must get closer by", hint: "Straight-line metres towards the pickup since accepting", step: "10", suffix: "m" },
        { key: "notMovingRecheckMin", label: "Check again after", hint: "After the nudge; the second failed check reassigns", step: "1", suffix: "min" },
        { key: "pickupHardCapMin", label: "Not started: cancel after", hint: "Safety net: accepted trips not started by then are cancelled", step: "5", suffix: "min" },
      ],
    },
    {
      title: "Long trips",
      icon: ClockIcon,
      description: "Started trips running far too long are flagged for review, never ended automatically.",
      fields: [
        { key: "stuckTripMinMin", label: "Stuck trip after", hint: "Started trips running at least this long are flagged…", step: "10", suffix: "min" },
        { key: "stuckDurationFactor", label: "Stuck: × estimate", hint: "…or this × the estimated minutes, if longer", step: "0.5", suffix: "×" },
      ],
    },
  ],
};

const DRIVERS: SettingsTab = {
  slug: "drivers",
  href: "/settings/drivers",
  label: "Drivers",
  summary: "Who may drive, and what happens to drivers who cancel too often.",
  sections: [
    {
      title: "Driver approval",
      icon: UserCheckIcon,
      description:
        "Every driver uploads RC + insurance (verified in Drivers › Approvals or Documents) and passes the identity check by hand: their driving licence and Aadhaar that you verify (Approvals › Documents to review) with their profile photo as the matching face. Drivers on apps older than 0.1.2 can't upload these, so they are approved on RC + insurance. Every profile photo waits for your approval. Drivers are told only about a rejection, or once everything is approved. Auto-approve on: drivers are approved the moment the last check passes; off: they wait in Approvals › Ready to approve.",
      fields: [{ key: "driverAutoApprove", label: "Auto-approve drivers", hint: "Off = you approve each ready driver yourself" }],
    },
    {
      title: "Driver cancellations",
      icon: UserXIcon,
      description:
        "Driver-fault cancellations ÷ assigned trips over 7 days (counting restarts after a pause). Judged from the minimum trips; from Warn at the driver gets a push and a Home banner, from Pause at they can't go online for the pause length (the repeat length if they were paused in the last 7 days). Admins can lift a pause on the driver page. Passengers are never paused.",
      fields: [
        { key: "cancelRateMinTrips", label: "Judge after", hint: "Assigned trips in the window before a rate counts", step: "1", suffix: "trips" },
        { key: "cancelRateNudge", label: "Warn at", hint: "Share cancelled (0.3 = 30 %)", step: "0.05", suffix: "×" },
        { key: "cancelRateBlock", label: "Pause at", hint: "Share cancelled (0.5 = 50 %)", step: "0.05", suffix: "×" },
        { key: "cancelBlockHours", label: "Pause length", hint: "First pause", step: "1", suffix: "h" },
        { key: "cancelBlockRepeatHours", label: "Repeat pause length", hint: "When paused in the last 7 days", step: "1", suffix: "h" },
      ],
    },
  ],
};

const SAFETY: SettingsTab = {
  slug: "safety",
  href: "/settings/safety",
  label: "Safety & support",
  summary: "SOS alerts, ride checks that ask the rider if everything is OK, and the support number in the apps.",
  sections: [
    {
      title: "Safety",
      icon: ShieldCheckIcon,
      description:
        "SOS from either app is recorded and listed on the SOS page (it refreshes every 10 s). Phones signed in with an admin number also get an urgent push. During a ride, a driver who stays put away from the pickup and drop gets the passenger an \"Is everything OK?\" push (\"Get help\" raises an SOS). At night a route change of more than 1 km does the same, the ride start offers sharing the trip and the end asks \"Did you reach safely?\".",
      fields: [
        { key: "sosAdminAlert", label: "SOS push to admins", hint: "Off = the SOS page only" },
        { key: "stopRadiusM", label: "Stopped within", hint: "Moving less than this counts as standing still", step: "5", suffix: "m" },
        { key: "stopMinutes", label: "Stopped for", hint: "Standing still this long (300 m or more from pickup and drop) asks the passenger", step: "1", suffix: "min" },
        { key: "stopDedupeMin", label: "Ask again after", hint: "At most one stop check per trip in this time", step: "1", suffix: "min" },
        { key: "deviationM", label: "Off route after", hint: "3 GPS fixes in a row this far from the quoted route are recorded", step: "10", suffix: "m" },
        { key: "nightStartHour", label: "Night starts", hint: "Hour in IST (22 = 10 pm): route changes over 1 km ask the passenger; start and end checks", step: "1", suffix: "h" },
        { key: "nightEndHour", label: "Night ends", hint: "Hour in IST (5 = 5 am); same as start = never night", step: "1", suffix: "h" },
      ],
    },
    {
      title: "Support",
      icon: LifeBuoyIcon,
      description: "Shown on the Help screens in both apps.",
      fields: [{ key: "supportPhone", label: "Support phone", hint: "Include the country code" }],
    },
  ],
};

/** The settings tabs in order; Settings › Apps follows them in the tab bar. */
export const SETTINGS_TABS: readonly SettingsTab[] = [FARES, DISPATCH, TRIPS, DRIVERS, SAFETY];

/** Shown on the last tab: keys a newer API added that no section knows yet, so they never go missing. */
export const OTHER_ICON: LucideIcon = PuzzleIcon;

/** The tab at /settings/[slug] ("" = /settings), if any. */
export function tabOf(slug: string): SettingsTab | undefined {
  return SETTINGS_TABS.find((t) => t.slug === slug);
}

/** Every key a section shows. */
export const KNOWN_KEYS: ReadonlySet<string> = new Set(SETTINGS_TABS.flatMap((t) => t.sections.flatMap((s) => s.fields.map((f) => f.key))));

/**
 * Where an old ?section= link (from the single Settings page, before 13 Dec 2026) now lives: "dispatch-eta" →
 * Dispatch, "trip-timeouts" → Trips.
 */
const OLD_SECTIONS: Record<string, string> = {
  "pricing-surge": "",
  "waiting-charge": "",
  "cancellation-fee": "",
  "dispatch-eta": "dispatch",
  "driver-ranking": "dispatch",
  "trip-timeouts": "trips",
  "driver-approval": "drivers",
  "driver-cancellations": "drivers",
  safety: "safety",
  support: "safety",
};

/** The tab href for an old ?section= value, or null when it isn't one. */
export function hrefForOldSection(section: string | undefined): string | null {
  if (!section || !(section in OLD_SECTIONS)) return null;
  return tabOf(OLD_SECTIONS[section])?.href ?? null;
}

/** Fields whose label, hint or key contain every word of [query] (the whole section when its title matches). */
export function matchFields(section: SettingsSection, query: string): readonly FieldDef[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return section.fields;
  const has = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  if (has(section.title)) return section.fields;
  return section.fields.filter((f) => has(`${f.label} ${f.hint} ${f.key}`));
}
