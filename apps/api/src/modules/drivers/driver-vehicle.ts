import { ConflictException } from '@nestjs/common';

import type { Prisma } from '../../generated/prisma/client.js';
import type { FuelType, VehicleKind } from '../../generated/prisma/enums.js';

export const PLATE_TAKEN = 'This number plate is already registered';
export const SHARED_CAR_ONLINE = 'Another driver is online with this vehicle';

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

/** One change at a time to who holds [plate], or is online with it, until the transaction ends. */
export async function lockPlate(tx: Prisma.TransactionClient, plate: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plate:${plate}`}))`;
}

/**
 * The operator whose car this is, when [driverId] may share it with the drivers who have it now ([holderIds]): one of
 * those drives for an operator who has also invited this driver (accepted or not). Null: they may not.
 */
async function sharingOperator(tx: Prisma.TransactionClient, driverId: string, holderIds: string[]): Promise<string | null> {
  const { user } = await tx.driver.findUniqueOrThrow({ where: { id: driverId }, select: { user: { select: { phone: true } } } });
  const operator = await tx.operator.findFirst({
    where: { AND: [{ drivers: { some: { driverId: { in: holderIds } } } }, { drivers: { some: { OR: [{ driverId }, { phone: user.phone, driverId: null }] } } }] },
    select: { id: true },
  });
  return operator?.id ?? null;
}

/**
 * Saves [driverId]'s vehicle (call inside a transaction). Same plate: their vehicle changes in place. A new plate is
 * another vehicle: the driver moves to the vehicle with that plate (a new record, or one nobody drives now, which
 * becomes theirs) and the one they leave stays on record, still theirs. Someone else's current plate → 409, unless one
 * operator has both drivers ([sharingOperator]): then they share the car as it is on record. Copies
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
  let details = {
    kind: fields.kind ?? current.kind,
    make: fields.make ?? current.make,
    model: fields.model ?? current.model,
    year: fields.year ?? current.year,
    fuel: fields.fuel ?? current.fuel,
    color: fields.color ?? current.color,
  };
  const plate = fields.plate ?? current.plate;
  if (driver.vehicle && plate === driver.vehicle.plate) {
    const sharers = { vehicleId: driver.vehicle.id, id: { not: driverId } };
    if (details.kind !== driver.vehicle.kind && (await tx.driver.count({ where: { ...sharers, isOnline: true } }))) {
      throw new ConflictException(SHARED_CAR_ONLINE);
    }
    await tx.vehicle.update({ where: { id: driver.vehicle.id }, data: details });
    await tx.driver.updateMany({ where: sharers, data: { vehicleKind: details.kind, vehicleModel: vehicleName(details.make, details.model), vehicleColor: details.color } });
  } else {
    await lockPlate(tx, plate);
    const holders = await tx.driver.findMany({ where: { plate, id: { not: driverId } }, select: { id: true } });
    const operatorId = holders.length ? await sharingOperator(tx, driverId, holders.map((h) => h.id)) : null;
    if (holders.length && !operatorId) throw new ConflictException(PLATE_TAKEN);
    const shared = operatorId ? await tx.vehicle.findUnique({ where: { plate } }) : null;
    let vehicleId: string;
    if (shared) {
      const { kind, make, model, year, fuel, color } = shared;
      details = { kind, make, model, year, fuel, color };
      vehicleId = shared.id;
      await tx.vehicle.update({ where: { id: vehicleId }, data: { operatorId } });
    } else {
      const vehicle = await tx.vehicle.upsert({
        where: { plate },
        create: { ...details, plate, ownerId: driverId, operatorId },
        update: { ...details, ownerId: driverId, operatorId },
        select: { id: true },
      });
      vehicleId = vehicle.id;
    }
    await tx.driver.update({ where: { id: driverId }, data: { vehicleId } });
  }
  await tx.driver.update({
    where: { id: driverId },
    data: { vehicleKind: details.kind, vehicleModel: vehicleName(details.make, details.model), vehicleColor: details.color, plate },
  });
}
