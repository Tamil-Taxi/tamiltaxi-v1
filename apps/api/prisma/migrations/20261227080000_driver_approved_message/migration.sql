-- When the driver got the WhatsApp "account approved" message (once per driver).
ALTER TABLE "Driver" ADD COLUMN "approvedMessageAt" TIMESTAMP(3);
