import { ConflictException } from '@nestjs/common';

import type { Prisma } from '../../generated/prisma/client.js';
import type { FuelType, VehicleKind } from '../../generated/prisma/enums.js';

export const PLATE_TAKEN = 'This number plate is already registered';

/** Vehicle details a driver or an admin sets; left out = unchanged. [plate] already in one form (plate.ts). */
export interface VehicleFields {
  kind?: VehicleKind;
  make?: string;
  model?: string;
  year?: number;
  fuel?: FuelType;
  color?: string;
  plate?: string;
}

/**
 * The name riders and admins read: "Honda Activa 6G" (make and model; the make not twice, as in models typed before
 * driver app 0.1.6 like "Honda Activa").
 */
export function vehicleName(make: string | null | undefined, model: string): string {
  const m = make?.trim() ?? '';
  if (!m || model.toLowerCase().startsWith(m.toLowerCase())) return model;
  return model ? `${m} ${model}` : m;
}

/**
 * Saves [driverId]'s vehicle (call inside a transaction). Same plate: their vehicle changes in place. A new plate is
 * another vehicle: the driver moves to the vehicle with that plate (a new record, or one nobody drives now, which
 * becomes theirs) and the one they leave stays on record, still theirs. Someone else's current plate → 409. Copies
 * kind, the name ([vehicleName]: make and model), colour and plate onto the driver row, which dispatch and trip
 * payloads read.
 */
export async function saveDriverVehicle(tx: Prisma.TransactionClient, driverId: string, fields: VehicleFields): Promise<void> {
  const driver = await tx.driver.findUniqueOrThrow({
    where: { id: driverId },
    select: { vehicleKind: true, vehicleModel: true, vehicleColor: true, plate: true, vehicle: true },
  });
  // Drivers made without a vehicle record (load-test seeds) start from the copy on their row.
  const current = driver.vehicle ?? { kind: driver.vehicleKind, make: null, model: driver.vehicleModel, year: null, fuel: null, color: driver.vehicleColor, plate: driver.plate };
  const details = {
    kind: fields.kind ?? current.kind,
    make: fields.make ?? current.make,
    model: fields.model ?? current.model,
    year: fields.year ?? current.year,
    fuel: fields.fuel ?? current.fuel,
    color: fields.color ?? current.color,
  };
  const plate = fields.plate ?? current.plate;
  if (driver.vehicle && plate === driver.vehicle.plate) {
    await tx.vehicle.update({ where: { id: driver.vehicle.id }, data: details });
  } else {
    const holder = await tx.vehicle.findUnique({ where: { plate }, select: { driver: { select: { id: true } } } });
    if (holder?.driver && holder.driver.id !== driverId) throw new ConflictException(PLATE_TAKEN);
    const vehicle = await tx.vehicle.upsert({
      where: { plate },
      create: { ...details, plate, ownerId: driverId },
      update: { ...details, ownerId: driverId },
      select: { id: true },
    });
    await tx.driver.update({ where: { id: driverId }, data: { vehicleId: vehicle.id } });
  }
  await tx.driver.update({
    where: { id: driverId },
    data: { vehicleKind: details.kind, vehicleModel: vehicleName(details.make, details.model), vehicleColor: details.color, plate },
  });
}
