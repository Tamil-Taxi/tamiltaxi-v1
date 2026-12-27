-- Rates by distance for a city's own fare rule (null = perKm all the way).
ALTER TABLE "CityFareRule" ADD COLUMN "kmSlabs" JSONB;
