import { REQUIRED_DOC_TYPES, type FuelType, type Gender, type IdentityStatus, type KycDocType, type KycDocument, type VehicleKind } from "./types";

/** Every date is shown in IST (Tamil Taxi runs in India) regardless of where the server runs. */
export const TIME_ZONE = "Asia/Kolkata";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Whole rupees with Indian digit grouping: 1420 → "₹1,420", 123456 → "₹1,23,456". */
export function formatInr(rupees: number | null | undefined): string {
  const value = Number.isFinite(rupees) ? Math.round(rupees as number) : 0;
  const sign = value < 0 ? "-" : "";
  return `${sign}₹${inr.format(Math.abs(value))}`;
}

/** Plain count with Indian grouping: 12345 → "12,345". */
export function formatCount(n: number): string {
  return inr.format(n);
}

// Numeric parts only, then fixed English month names: ICU data differs between Node and browsers ("Sep" vs "Sept"),
// which would otherwise cause hydration mismatches.
const dateParts = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, day: "numeric", month: "numeric", year: "numeric" });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dateFmt = {
  format(d: Date): string {
    const parts = Object.fromEntries(dateParts.formatToParts(d).map((p) => [p.type, p.value]));
    return `${Number(parts.day)} ${MONTHS[Number(parts.month) - 1]} ${parts.year}`;
  },
};
const timeFmt = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true });
const dayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric" });

function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/** "25 Sep 2026". */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "–";
  return dateFmt.format(toDate(value));
}

/** Today's date in India, "2026-11-01" (the min of a date input). */
export function istDayKey(now: Date = new Date()): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

/**
 * A document's valid-until date ("2027-03-31…"): the label and how close it is. "soon" = 30 days or fewer (it is on
 * Documents › Expiring soon and the driver gets reminders); "expired" = past (the API rejects it within the hour).
 */
export function expiryInfo(expiresOn: string | null | undefined, now: Date = new Date()): { label: string; tone: "ok" | "soon" | "expired" } | null {
  if (!expiresOn) return null;
  const day = expiresOn.slice(0, 10);
  const left = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${istDayKey(now)}T00:00:00Z`)) / 86_400_000);
  const date = dateFmt.format(new Date(`${day}T12:00:00Z`));
  if (left < 0) return { label: `Expired ${date}`, tone: "expired" };
  if (left <= 30) return { label: `Valid until ${date} · ${left === 0 ? "last day" : left === 1 ? "1 day left" : `${left} days left`}`, tone: "soon" };
  return { label: `Valid until ${date}`, tone: "ok" };
}

/** "25 Sep 2026, 8:42 pm". */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "–";
  const d = toDate(value);
  return `${dateFmt.format(d)}, ${timeFmt.format(d).toLowerCase()}`;
}

/** "8:42 pm". */
export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return "–";
  return timeFmt.format(toDate(value)).toLowerCase();
}

/** "just now", "12 min", "5 h", "3 days": how long ago, for "waiting since" columns. */
export function formatAgo(value: string | Date | null | undefined, now: Date = new Date()): string {
  if (!value) return "–";
  const min = Math.floor((now.getTime() - toDate(value).getTime()) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}

/** Chart label for a "YYYY-MM-DD" day: "Fri 25". */
export function formatDayLabel(isoDay: string): string {
  return dayFmt.format(new Date(`${isoDay}T00:00:00Z`));
}

/** A "YYYY-MM-DD" day: "25 Nov" (charts and tables over weeks). */
export function formatDayMonth(isoDay: string): string {
  const [, month, day] = isoDay.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

/** "+919000000001" → "+91 90000 00001". */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "–";
  // A deleted account keeps "deleted:<id>" instead of the number.
  if (phone.startsWith("deleted:")) return "Deleted account";
  const m = /^\+91(\d{5})(\d{5})$/.exec(phone);
  return m ? `+91 ${m[1]} ${m[2]}` : phone;
}

/** Only the last 4 digits, for lists seen over a shoulder: "+91 ••••• •6123" (the full number one tap away). */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone || phone.startsWith("deleted:")) return formatPhone(phone);
  const m = /^\+91(\d{6})(\d{4})$/.exec(phone);
  if (m) return `+91 ••••• •${m[2]}`;
  return phone.length > 4 ? `${"•".repeat(phone.length - 4)}${phone.slice(-4)}` : phone;
}

/** Last 8 characters of a cuid, upper-cased: good enough to tell trips apart in a table. */
export function shortId(id: string): string {
  return id.slice(-8).toUpperCase();
}

/** "IN_PROGRESS" → "In progress". */
export function humanize(value: string | null | undefined): string {
  if (!value) return "–";
  const text = value.toLowerCase().replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const VEHICLE_LABELS: Record<VehicleKind, string> = {
  BIKE: "Bike",
  SCOOTY: "Scooty",
  AUTO: "Auto",
  CAB: "Mini",
  SEDAN: "Sedan",
  SUV: "SUV",
  GOODS_BIKE: "Goods bike",
  SCOOTY_PARCEL: "Parcel on Scooty",
  AUTO_PARCEL: "Parcel on Auto",
  THREE_WHEELER: "3-wheeler",
  MINI_TRUCK: "Mini truck",
  PICKUP: "Pickup",
  TRUCK: "Truck",
};

export function vehicleLabel(kind: VehicleKind): string {
  return VEHICLE_LABELS[kind] ?? humanize(kind);
}

const VEHICLE_ART: Record<VehicleKind, string> = {
  BIKE: "bike",
  SCOOTY: "scooty",
  AUTO: "auto",
  CAB: "mini",
  SEDAN: "sedan",
  SUV: "suv",
  GOODS_BIKE: "goods_bike",
  SCOOTY_PARCEL: "goods_scooty",
  AUTO_PARCEL: "auto",
  THREE_WHEELER: "three_wheeler",
  MINI_TRUCK: "mini_truck",
  PICKUP: "pickup",
  TRUCK: "truck",
};

/** The apps' picture of a vehicle type (copied from packages/tamiltaxi_ui/assets/vehicles into public/vehicles). */
export function vehicleArt(kind: VehicleKind): string {
  return `/vehicles/${VEHICLE_ART[kind] ?? "mini"}.webp`;
}

/**
 * The name riders and admins read, as the API copies it onto the driver: "Honda Activa 6G" (the make not twice, as in
 * models typed before driver app 0.1.6 like "Honda Activa").
 */
export function vehicleName(make: string | null | undefined, model: string): string {
  const m = make?.trim() ?? "";
  if (!m || model.toLowerCase().startsWith(m.toLowerCase())) return model;
  return model ? `${m} ${model}` : m;
}

const FUEL_LABELS: Record<FuelType, string> = {
  PETROL: "Petrol",
  DIESEL: "Diesel",
  CNG: "CNG",
  LPG: "LPG",
  ELECTRIC: "Electric",
  PETROL_CNG: "Petrol + CNG",
  PETROL_LPG: "Petrol + LPG",
  HYBRID: "Hybrid",
};

export function fuelLabel(fuel: FuelType | null | undefined): string {
  return fuel ? (FUEL_LABELS[fuel] ?? humanize(fuel)) : "–";
}

/** The apps offer Male, Female and Other; "Other" is stored as PREFER_NOT_TO_SAY. */
const GENDER_LABELS: Record<Gender, string> = { MALE: "Male", FEMALE: "Female", PREFER_NOT_TO_SAY: "Other" };

export function genderLabel(gender: Gender | null | undefined): string {
  return gender ? (GENDER_LABELS[gender] ?? humanize(gender)) : "–";
}

/** Whole years from a date of birth ("1994-03-14…", a calendar date) to today in India. */
export function ageOn(dateOfBirth: string, now: Date = new Date()): number {
  const [y, m, d] = dateOfBirth.slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = istDayKey(now).split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

/** "14 Mar 1994 · 32 years". */
export function birthDateLabel(dateOfBirth: string | null | undefined, now: Date = new Date()): string {
  if (!dateOfBirth) return "–";
  const day = dateOfBirth.slice(0, 10);
  return `${dateFmt.format(new Date(`${day}T12:00:00Z`))} · ${ageOn(day, now)} years`;
}

const DOC_LABELS: Record<KycDocType, string> = {
  DRIVING_LICENCE: "Driving licence",
  AADHAAR: "Aadhaar",
  VEHICLE_RC: "Vehicle RC",
  INSURANCE: "Insurance",
  POLICE_VERIFICATION: "Police verification",
  SELFIE: "Selfie",
};

export function docLabel(type: KycDocType): string {
  return DOC_LABELS[type] ?? humanize(type);
}

/** KYC progress: verified RC + insurance, plus the identity check when [identity] is given. */
export function kycProgress(docs: readonly Pick<KycDocument, "type" | "status">[], identity?: IdentityStatus): { verified: number; total: number } {
  // RC and insurance, plus the identity check as one step (the licence and Aadhaar by hand are part of it).
  const verified = docs.filter((d) => REQUIRED_DOC_TYPES.includes(d.type) && d.status === "VERIFIED").length;
  if (identity === undefined) return { verified, total: REQUIRED_DOC_TYPES.length };
  return { verified: verified + (identity === "APPROVED" ? 1 : 0), total: REQUIRED_DOC_TYPES.length + 1 };
}

/** Name or a phone fallback, for tables. */
export function displayName(user: { name: string | null; phone: string } | null | undefined): string {
  if (!user) return "–";
  return user.name?.trim() || formatPhone(user.phone);
}

/** Initials for avatars: "Karthik S" → "KS". */
export function initials(name: string | null | undefined): string {
  if (!name?.trim()) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}
