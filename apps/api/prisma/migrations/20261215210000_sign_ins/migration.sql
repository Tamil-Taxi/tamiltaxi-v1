-- Every sign-in to the apps, for Admin › Analytics (schema: model SignIn).
-- CreateTable
CREATE TABLE "SignIn" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "app" "AppKind" NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isBackfilled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SignIn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SignIn_userId_app_at_idx" ON "SignIn"("userId", "app", "at");

-- CreateIndex
CREATE INDEX "SignIn_at_idx" ON "SignIn"("at");

-- AddForeignKey
ALTER TABLE "SignIn" ADD CONSTRAINT "SignIn_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The sign-ins accounts already kept: the first (the account is made when its first code is checked) and the latest, when
-- that is a later one. Which app wasn't kept: the driver app for people with a driver profile or with push registered
-- only there, else the rider app. Admins are left out (their latest sign-in may be the panel's), and so are accounts that
-- never signed in (seeds).
WITH people AS (
  SELECT u."id", u."createdAt", u."lastSignInAt",
    (CASE
      WHEN EXISTS (SELECT 1 FROM "Driver" d WHERE d."userId" = u."id") THEN 'DRIVER'
      WHEN EXISTS (SELECT 1 FROM "DeviceToken" t WHERE t."userId" = u."id" AND t."app" = 'DRIVER')
        AND NOT EXISTS (SELECT 1 FROM "DeviceToken" t WHERE t."userId" = u."id" AND t."app" = 'PASSENGER') THEN 'DRIVER'
      ELSE 'PASSENGER'
    END)::"AppKind" AS app
  FROM "User" u
  WHERE u."role" <> 'ADMIN' AND u."lastSignInAt" IS NOT NULL
)
INSERT INTO "SignIn" ("id", "userId", "app", "at", "isBackfilled")
SELECT 'first_' || "id", "id", app, "createdAt", true FROM people
UNION ALL
SELECT 'last_' || "id", "id", app, "lastSignInAt", true FROM people WHERE "lastSignInAt" > "createdAt" + INTERVAL '1 minute';
