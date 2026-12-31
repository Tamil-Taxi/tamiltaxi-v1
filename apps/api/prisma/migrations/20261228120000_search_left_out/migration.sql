-- Why drivers in range were left out of a search round (null on rounds logged before this).
ALTER TABLE "TripSearch" ADD COLUMN "saidNo" INTEGER,
ADD COLUMN "paused" INTEGER,
ADD COLUMN "ownAccount" INTEGER,
ADD COLUMN "prefsMismatch" INTEGER;
