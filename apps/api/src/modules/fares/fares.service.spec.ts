import { TripKind, VehicleKind } from '../../generated/prisma/enums.js';
import type { GeoService } from '../geo/geo.service.js';
import type { MapsService } from '../maps/maps.service.js';
import { SETTING_DEFAULTS } from '../settings/settings.defaults.js';
import type { SettingsService } from '../settings/settings.service.js';
import { quoteFare } from './fare-engine.js';
import { FaresService, nightMultiplier } from './fares.service.js';

const pickup = { lat: 10.98085, lng: 77.04175 };
const drop = { lat: 10.98833, lng: 76.96269 };

function service(): { fares: FaresService; estimate: ReturnType<typeof vi.fn> } {
  // The car and two-wheeler routes differ, as Google's often do.
  const estimate = vi.fn(async (p: { vehicleKind?: VehicleKind }) =>
    p.vehicleKind === VehicleKind.BIKE ? { distanceKm: 16.5, durationMin: 55 } : { distanceKm: 11.4, durationMin: 38 },
  );
  const geo = { locate: vi.fn(async () => ({ cityId: null, multiplier: 1, vehicleMultipliers: {} })), fareRule: vi.fn(async () => null) } as unknown as GeoService;
  const settings = { all: vi.fn(async () => SETTING_DEFAULTS) } as unknown as SettingsService;
  const fares = new FaresService({ estimate } as unknown as MapsService, geo, {} as never, {} as never, settings, {} as never);
  return { fares, estimate };
}

describe('FaresService', () => {
  it('books a bike at the fare P-10 showed: both priced on the one car route', async () => {
    const { fares, estimate } = service();
    const shown = (await fares.quoteAll({ pickup, drop, kind: TripKind.RIDE })).find((q) => q.vehicleKind === VehicleKind.BIKE);
    const booked = await fares.quoteOne({ pickup, drop, vehicleKind: VehicleKind.BIKE });
    expect(booked.total).toBe(shown?.total);
    expect(booked.distanceKm).toBe(11.4);
    expect(estimate.mock.calls.map((c) => (c[0] as { vehicleKind: VehicleKind }).vehicleKind)).toEqual([VehicleKind.CAB, VehicleKind.CAB]);
  });

  it("passes Google's travel minutes through for display, the time charge stays on the fare minutes", async () => {
    const { fares, estimate } = service();
    estimate.mockResolvedValue({ distanceKm: 11.4, durationMin: 38, travelMin: 24 });
    const bike = (await fares.quoteAll({ pickup, drop, kind: TripKind.RIDE })).find((q) => q.vehicleKind === VehicleKind.BIKE);
    expect(bike).toMatchObject({ durationMin: 38, travelMin: 24 });
    const withoutTraffic = await fares.quoteOnRoute({ pickup, route: { distanceKm: 11.4, durationMin: 38 }, vehicleKind: VehicleKind.BIKE });
    expect(bike?.timeCharge).toBe(withoutTraffic.timeCharge);
    expect(bike?.total).toBe(withoutTraffic.total);
  });

  it('lists every ride tier in order: Bike, Scooty, Auto, Mini, Sedan, SUV', async () => {
    const { fares } = service();
    const quotes = await fares.quoteAll({ pickup, drop, kind: TripKind.RIDE });
    expect(quotes.map((q) => q.vehicleKind)).toEqual([
      VehicleKind.BIKE,
      VehicleKind.SCOOTY,
      VehicleKind.AUTO,
      VehicleKind.CAB,
      VehicleKind.SEDAN,
      VehicleKind.SUV,
    ]);
    const total = Object.fromEntries(quotes.map((q) => [q.vehicleKind, q.total]));
    expect(total[VehicleKind.SEDAN]).toBeGreaterThan(total[VehicleKind.CAB]);
    expect(total[VehicleKind.SUV]).toBeGreaterThan(total[VehicleKind.SEDAN]);
  });

  it('prices goods on the three-wheeler route, booked or listed', async () => {
    const { fares, estimate } = service();
    await fares.quoteAll({ pickup, drop, kind: TripKind.PARCEL });
    await fares.quoteOne({ pickup, drop, vehicleKind: VehicleKind.GOODS_BIKE });
    expect(estimate.mock.calls.map((c) => (c[0] as { vehicleKind: VehicleKind }).vehicleKind)).toEqual([VehicleKind.THREE_WHEELER, VehicleKind.THREE_WHEELER]);
  });

  it("measures every vehicle's nearest drivers with one ETA lookup", async () => {
    const { fares } = service();
    const three: VehicleKind[] = [VehicleKind.BIKE, VehicleKind.AUTO, VehicleKind.CAB];
    const quotes = (await fares.quoteAll({ pickup, drop, kind: TripKind.RIDE })).filter((q) => three.includes(q.vehicleKind));
    const nearby = vi.fn(async (p: { kind: VehicleKind }) =>
      p.kind === VehicleKind.CAB ? [] : [{ driverId: `${p.kind}-1`, lat: 11.0, lng: 77.0, distanceKm: 2 }, { driverId: `${p.kind}-2`, lat: 10.99, lng: 77.02, distanceKm: 1 }],
    );
    const minutesMany = vi.fn(async (p: { froms: unknown[] }) => p.froms.map((_, i) => 10 + i));
    const withEta = new FaresService(
      {} as never,
      {} as never,
      { nearby } as never,
      { minutesMany } as never,
      { all: vi.fn(async () => SETTING_DEFAULTS) } as unknown as SettingsService,
      {} as never,
    );
    const out = await withEta.withPickupEta(quotes, pickup, { womenOnly: false });
    expect(minutesMany).toHaveBeenCalledTimes(1);
    expect((minutesMany.mock.calls[0][0] as { froms: unknown[] }).froms).toHaveLength(4);
    const byKind = Object.fromEntries(out.map((q) => [q.vehicleKind, q.pickupEtaMin]));
    // Bike's drivers are origins 0-1, auto's 2-3 (nearest first); nobody near for a cab.
    expect(byKind).toEqual({ [VehicleKind.BIKE]: 10, [VehicleKind.AUTO]: 12, [VehicleKind.CAB]: null });
  });

  it("asks Google for P-10's ETAs only with Road ETA on Choose a ride switched on", async () => {
    const quotes = (await service().fares.quoteAll({ pickup, drop, kind: TripKind.RIDE })).filter((q) => q.vehicleKind === VehicleKind.AUTO);
    const nearby = vi.fn(async () => [{ driverId: 'auto-1', lat: 11.0, lng: 77.0, distanceKm: 2 }]);
    const useRoad = async (overrides: Partial<Record<'useRoadEta' | 'useRoadEtaQuotes', boolean>>): Promise<boolean> => {
      const minutesMany = vi.fn(async (p: { froms: unknown[]; useRoad: boolean }) => p.froms.map(() => 4));
      const settings = { all: vi.fn(async () => ({ ...SETTING_DEFAULTS, ...overrides })) } as unknown as SettingsService;
      await new FaresService({} as never, {} as never, { nearby } as never, { minutesMany } as never, settings, {} as never).withPickupEta(quotes, pickup, { womenOnly: false });
      return minutesMany.mock.calls[0][0].useRoad;
    };
    expect(await useRoad({})).toBe(false); // the default: no Google calls for a search
    expect(await useRoad({ useRoadEtaQuotes: true })).toBe(true);
    expect(await useRoad({ useRoadEta: false, useRoadEtaQuotes: true })).toBe(false); // Road ETA off stops it everywhere
  });
});

describe('Bike and Scooty night fare (default settings)', () => {
  const at = (hourIst: number): Date => new Date(Date.UTC(2026, 11, 31, hourIst - 6, 30)); // hh:00 IST
  const fare = (km: number, hourIst: number): number =>
    quoteFare({ vehicleKind: 'BIKE', route: { distanceKm: km, durationMin: 10 }, night: nightMultiplier('BIKE', SETTING_DEFAULTS, at(hourIst)) }).total;

  it("matches the drivers' rate card: ₹15 a km (min ₹50) by day, ₹20 a km (min ₹60) from 10 pm to 6 am", () => {
    const kms = [1, 3, 4, 5, 7, 10, 15, 20];
    expect(kms.map((km) => fare(km, 21))).toEqual([50, 50, 60, 75, 105, 150, 225, 300]);
    expect(kms.map((km) => fare(km, 22))).toEqual([60, 60, 80, 100, 140, 200, 300, 400]);
    expect([fare(10, 29), fare(10, 30)]).toEqual([200, 150]); // 5 am, 6 am
  });
});
