import type { VehicleKind } from '../../generated/prisma/enums.js';

/** A stretch of the trip from [fromKm] to the next slab (the last one has no end) and its rate a km. */
export interface KmSlab {
  readonly fromKm: number;
  readonly perKm: number;
}

/** Per-vehicle rates. fare = max(minFare, (base + distance + perMin × min) × multiplier). */
export interface FareRule {
  readonly base: number;
  /** The distance rate; with [kmSlabs] only what older apps show and their meter charges (about the slabs' average). */
  readonly perKm: number;
  /** Rates by distance: each stretch of the trip pays its own slab's rate. Missing = [perKm] all the way. */
  readonly kmSlabs?: readonly KmSlab[];
  readonly perMin: number;
  readonly minFare: number;
  /** The minimum at night, when it isn't [minFare] × the night multiplier: the night fare then multiplies only the ride. */
  readonly nightMinFare?: number;
  /** Waiting charge: rupees per started minute the driver waits at the pickup after the free minutes. */
  readonly waitPerMin: number;
  /** The most this vehicle's waiting charge can be, when lower than the `waitMaxCharge` setting. */
  readonly waitMaxCharge?: number;
  /** Minutes until the nearest driver usually arrives (display only). */
  readonly etaMin: number;
  readonly isGoods: boolean;
  /** Seats (rides) or capacity in kg (goods). */
  readonly capacity: number;
}

/**
 * Same rates as the apps (packages/tamiltaxi_data/lib/src/seed.dart), in the order the vehicle list shows them:
 * Bike, Scooty, Auto, Mini (CAB), Sedan, SUV.
 */
export const FARE_RULES: Readonly<Record<VehicleKind, FareRule>> = {
  // Bike and Scooty rides (owner, 31 Dec 2026, the drivers' own rate card): ₹15 a km, at least ₹50; at night ₹20 a km
  // (`bikeNightMultiplier` 1.33), at least ₹60.
  BIKE: { base: 0, perKm: 15, perMin: 0, minFare: 50, nightMinFare: 60, waitPerMin: 1, waitMaxCharge: 20, etaMin: 2, isGoods: false, capacity: 1 },
  SCOOTY: { base: 0, perKm: 15, perMin: 0, minFare: 50, nightMinFare: 60, waitPerMin: 1, waitMaxCharge: 20, etaMin: 3, isGoods: false, capacity: 1 },
  // Tamil Nadu government auto fare (G.O. Ms. No. 366, Home (Transport-I), 27 Oct 2026): ₹50 for the first 1.8 km, then
  // ₹25 a km, no time charge, waiting ₹1 a minute. base 5 + 25 × km is exactly ₹50 at 1.8 km; the minimum covers less.
  AUTO: { base: 5, perKm: 25, perMin: 0, minFare: 50, waitPerMin: 1, etaMin: 4, isGoods: false, capacity: 3 },
  CAB: { base: 0, perKm: 26, perMin: 0, minFare: 90, waitPerMin: 2, etaMin: 6, isGoods: false, capacity: 4 },
  SEDAN: { base: 0, perKm: 30, perMin: 0, minFare: 110, waitPerMin: 2, etaMin: 7, isGoods: false, capacity: 4 },
  SUV: { base: 0, perKm: 60, perMin: 0, minFare: 150, waitPerMin: 3, etaMin: 9, isGoods: false, capacity: 6 },
  // Parcels on a two-wheeler pay its ride rates, the night ones too (owner, 31 Dec 2026).
  GOODS_BIKE: { base: 0, perKm: 15, perMin: 0, minFare: 50, nightMinFare: 60, waitPerMin: 1, etaMin: 3, isGoods: true, capacity: 10 },
  // Parcel on Scooty: 20 kg on the footboard and seat (vehicle-match.ts).
  SCOOTY_PARCEL: { base: 0, perKm: 15, perMin: 0, minFare: 50, nightMinFare: 60, waitPerMin: 1, etaMin: 3, isGoods: true, capacity: 20 },
  // Parcel on Auto: the government auto rate with a ₹5 higher minimum, inside the auto (vehicle-match.ts).
  AUTO_PARCEL: { base: 5, perKm: 25, perMin: 0, minFare: 55, waitPerMin: 1, etaMin: 4, isGoods: true, capacity: 100 },
  THREE_WHEELER: { base: 50, perKm: 15, perMin: 0.55, minFare: 120, waitPerMin: 2, etaMin: 6, isGoods: true, capacity: 500 },
  MINI_TRUCK: { base: 140, perKm: 35, perMin: 0.2, minFare: 300, waitPerMin: 3, etaMin: 9, isGoods: true, capacity: 750 },
  PICKUP: { base: 250, perKm: 45, perMin: 1, minFare: 500, waitPerMin: 3, etaMin: 12, isGoods: true, capacity: 1500 },
  TRUCK: { base: 500, perKm: 70, perMin: 1.5, minFare: 1000, waitPerMin: 4, etaMin: 15, isGoods: true, capacity: 4000 },
} as const;

/** Tiers that charge the government night fare (settings `autoNightMultiplier`, fares.service.ts `nightMultiplier`). */
export const NIGHT_FARE_KINDS: ReadonlySet<VehicleKind> = new Set<VehicleKind>(['AUTO', 'AUTO_PARCEL']);

/** Tiers that charge the two-wheelers' night fare (settings `bikeNightMultiplier`), their parcels included. */
export const BIKE_NIGHT_KINDS: ReadonlySet<VehicleKind> = new Set<VehicleKind>(['BIKE', 'SCOOTY', 'GOODS_BIKE', 'SCOOTY_PARCEL']);

/**
 * The vehicles listed for a ride or a parcel in town (P-10, PP-06, "Book any"), in [FARE_RULES] order. Like Porter, the
 * truck isn't one: it goes with Packers & Movers and goods to another town (goods-modes.ts).
 */
export const inTownKinds = (goods: boolean): VehicleKind[] =>
  (Object.keys(FARE_RULES) as VehicleKind[]).filter((k) => FARE_RULES[k].isGoods === goods && k !== 'TRUCK');
