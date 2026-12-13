-- Vehicles kept apart from drivers (schema: model Vehicle), and drivers' date of birth.
-- CreateEnum
CREATE TYPE "FuelType" AS ENUM ('PETROL', 'DIESEL', 'CNG', 'LPG', 'ELECTRIC');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "dateOfBirth" DATE;

-- AlterTable
ALTER TABLE "Driver" ADD COLUMN     "vehicleId" TEXT;

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" TEXT NOT NULL,
    "kind" "VehicleKind" NOT NULL,
    "make" TEXT,
    "model" TEXT NOT NULL,
    "year" INTEGER,
    "fuel" "FuelType",
    "color" TEXT NOT NULL DEFAULT '',
    "plate" TEXT NOT NULL,
    "ownerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_plate_key" ON "Vehicle"("plate");

-- CreateIndex
CREATE INDEX "Vehicle_ownerId_idx" ON "Vehicle"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Driver_vehicleId_key" ON "Driver"("vehicleId");

-- AddForeignKey
ALTER TABLE "Driver" ADD CONSTRAINT "Driver_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Each driver's vehicle as it is today becomes their vehicle record, owned by them. Deleted accounts (a tombstone
-- plate) get none.
INSERT INTO "Vehicle" ("id", "kind", "model", "color", "plate", "ownerId", "createdAt", "updatedAt")
SELECT 'veh_' || "id", "vehicleKind", "vehicleModel", "vehicleColor", "plate", "id", "createdAt", CURRENT_TIMESTAMP
FROM "Driver" WHERE "plate" NOT LIKE 'DELETED-%';
UPDATE "Driver" SET "vehicleId" = 'veh_' || "id" WHERE "plate" NOT LIKE 'DELETED-%';
