-- Tamil Taxi Operator: car owners, the drivers they invite, and cars shared by one operator's drivers (a plate is no
-- longer unique per driver; drivers/driver-vehicle.ts decides who may share one).
-- AlterEnum
ALTER TYPE "AppKind" ADD VALUE 'OPERATOR';

-- DropIndex
DROP INDEX "Driver_vehicleId_key";

-- DropIndex
DROP INDEX "Driver_plate_key";

-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "operatorId" TEXT;

-- CreateTable
CREATE TABLE "Operator" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Operator_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperatorDriver" (
    "id" TEXT NOT NULL,
    "operatorId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "driverId" TEXT,
    "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),

    CONSTRAINT "OperatorDriver_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Operator_userId_key" ON "Operator"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OperatorDriver_driverId_key" ON "OperatorDriver"("driverId");

-- CreateIndex
CREATE INDEX "OperatorDriver_phone_idx" ON "OperatorDriver"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "OperatorDriver_operatorId_phone_key" ON "OperatorDriver"("operatorId", "phone");

-- CreateIndex
CREATE INDEX "Driver_vehicleId_idx" ON "Driver"("vehicleId");

-- CreateIndex
CREATE INDEX "Driver_plate_idx" ON "Driver"("plate");

-- CreateIndex
CREATE INDEX "Vehicle_operatorId_idx" ON "Vehicle"("operatorId");

-- AddForeignKey
ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "Operator"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Operator" ADD CONSTRAINT "Operator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperatorDriver" ADD CONSTRAINT "OperatorDriver_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "Operator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OperatorDriver" ADD CONSTRAINT "OperatorDriver_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE CASCADE ON UPDATE CASCADE;

