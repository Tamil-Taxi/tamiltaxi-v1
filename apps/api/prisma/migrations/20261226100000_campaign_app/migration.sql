-- Which app a campaign goes to: every rider (as before) or every driver.
ALTER TABLE "Campaign" ADD COLUMN "app" "AppKind" NOT NULL DEFAULT 'PASSENGER';
