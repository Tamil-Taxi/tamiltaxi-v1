-- Popups (6j): a picture and one button over Home, in the rider or the driver app, for chosen cities and driver statuses.
ALTER TYPE "PromoPlacement" ADD VALUE 'POPUP';

ALTER TABLE "Promo" ADD COLUMN "app" "AppKind" NOT NULL DEFAULT 'PASSENGER',
ADD COLUMN "buttonLabel" TEXT,
ADD COLUMN "cityIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "driverStatuses" "DriverStatus"[] DEFAULT ARRAY[]::"DriverStatus"[];
