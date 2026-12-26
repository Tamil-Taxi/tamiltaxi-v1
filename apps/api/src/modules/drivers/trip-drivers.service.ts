import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/prisma/prisma.service.js';
import { VehicleKind } from '../../generated/prisma/enums.js';
import { DriverLocationService, type NearbyDriver } from './driver-location.service.js';
import { driverKindsFor, serviceOffAmong, smallerCabService } from './vehicle-match.js';

/** A free driver who can take the trip, with their own vehicle ([kind], for the ETA and the fare they take it at). */
export interface CapableDriver extends NearbyDriver {
  readonly kind: VehicleKind;
}

/**
 * Who can take a trip booked as a vehicle: that vehicle's free drivers, plus the others vehicle-match.ts allows (bikes
 * and scooters for a goods-bike parcel and autos for Parcel on Auto while their Parcels service is on, goods
 * 3-wheelers for Parcel on Auto, scooters for a Bike ride, bigger cabs for a smaller cab's trip while
 * they have that service on). Used by dispatch, the vehicle list's pickup ETAs and "Book any".
 */
@Injectable()
export class TripDriversService {
  constructor(
    private readonly location: DriverLocationService,
    private readonly prisma: PrismaService,
  ) {}

  /** Nearest first (hexagon ring, then straight line), like [DriverLocationService.nearby]. */
  async nearby(params: { kind: VehicleKind; lat: number; lng: number; radiusKm: number; limit: number }): Promise<CapableDriver[]> {
    const perKind = await Promise.all(
      driverKindsFor(params.kind).map(async (kind) => (await this.location.nearby({ ...params, kind })).map((d) => ({ ...d, kind }))),
    );
    const [own, ...others] = perKind;
    const extra = others.flat();
    if (extra.length === 0) return own;
    // Services a driver switches on or off: bikes and autos without Parcels get no parcels, a Sedan without Mini trips
    // no Mini trips.
    const isParcel = params.kind === VehicleKind.GOODS_BIKE || params.kind === VehicleKind.SCOOTY_PARCEL || params.kind === VehicleKind.AUTO_PARCEL;
    const riders = extra.filter((d) => d.kind !== VehicleKind.THREE_WHEELER);
    const service = isParcel ? 'parcels' : smallerCabService(params.kind);
    const off = service ? await serviceOffAmong(this.prisma, service, riders, new Date()) : new Set<string>();
    return [...own, ...extra.filter((d) => !off.has(d.driverId))].sort((a, b) => a.ring - b.ring || a.distanceKm - b.distanceKm);
  }
}
