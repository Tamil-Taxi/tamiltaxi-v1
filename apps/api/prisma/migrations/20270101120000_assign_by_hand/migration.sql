-- A driver staff picked by phone for a trip booked for later: it goes straight to them when its search would start.
ALTER TABLE "Trip" ADD COLUMN "plannedDriverId" TEXT,
ADD COLUMN "plannedById" TEXT;

CREATE INDEX "Trip_plannedDriverId_idx" ON "Trip"("plannedDriverId");

ALTER TABLE "Trip" ADD CONSTRAINT "Trip_plannedDriverId_fkey" FOREIGN KEY ("plannedDriverId") REFERENCES "Driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- The trip was given to the driver by staff, without a request.
ALTER TABLE "TripOffer" ADD COLUMN "isAssigned" BOOLEAN NOT NULL DEFAULT false;
