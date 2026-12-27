/**
 * The WhatsApp "account approved" message to drivers approved before it existed. Counts them; sends only with --send
 * (each message costs money). Those who got it are skipped, so it is safe to run again. Slow on purpose: our number is
 * also on the WhatsApp Business app (coexistence: at most 20 messages a second) and may start chats with 2,000 people
 * a day (WATX › WhatsApp › Overview, 27 Dec 2026). In the API container:
 *   node dist/scripts/send-driver-approved.js [--send]
 */
import { loadEnv } from '../core/config/env.js';
import { PrismaService } from '../core/prisma/prisma.service.js';
import { WatxClient } from '../core/whatsapp/watx.client.js';
import { DriverApprovedMessageService } from '../modules/notifications/driver-approved-message.service.js';
import { SettingsService } from '../modules/settings/settings.service.js';

const MAX_PER_RUN = 1_000;
const GAP_MS = 1_000;
const MAX_REFUSED_IN_A_ROW = 3;

const env = loadEnv();
const prisma = new PrismaService(env);
const watx = new WatxClient(env);
const messages = new DriverApprovedMessageService(prisma, new SettingsService(prisma), watx, env);
const drivers = await prisma.driver.findMany({ where: messages.waiting(), select: { id: true }, orderBy: { createdAt: 'asc' } });
console.log(`${drivers.length} approved drivers haven't had the message. WhatsApp ${watx.isEnabled ? 'is set up' : 'is NOT set up (WATX_API_KEY)'}.`);
if (process.argv.includes('--send') && watx.isEnabled) {
  let sent = 0;
  let refused = 0;
  for (const d of drivers.slice(0, MAX_PER_RUN)) {
    if (await messages.send(d.id)) {
      sent++;
      refused = 0;
    } else if (++refused === MAX_REFUSED_IN_A_ROW) {
      console.log(`Stopped: ${refused} refused in a row (see the warnings above).`);
      break;
    }
    await new Promise((done) => setTimeout(done, GAP_MS));
  }
  console.log(`Sent ${sent}; ${drivers.length - sent} still waiting.`);
}
await prisma.$disconnect();
