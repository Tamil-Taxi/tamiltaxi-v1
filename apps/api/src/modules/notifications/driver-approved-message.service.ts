import { Inject, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

import type { Env } from '../../core/config/env.js';
import { ENV } from '../../core/config/env.token.js';
import { DomainEvents, DriverApprovedEvent } from '../../core/events/domain-events.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { WatxClient } from '../../core/whatsapp/watx.client.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { DriverStatus } from '../../generated/prisma/enums.js';
import { SettingsService } from '../settings/settings.service.js';

/** The approved Tamil template: greeting picture, one variable (the first name), button to the drivers' channel. */
const TEMPLATE = 'driver_account_approved';
const LANGUAGE = 'ta';
/** The template's picture (docs/design/assets/whatsapp/), pinned to a commit: WhatsApp fetches it for every message. */
const PICTURE =
  'https://cdn.jsdelivr.net/gh/Tamil-Taxi/tamiltaxi-v1@a97e8e385482292dd50edd479471c3286829728d/docs/design/assets/whatsapp/driver-approved.jpg';

/** The first name; "Driver" without one (Meta refuses a blank value). */
export function firstName(name: string | null): string {
  return (name ?? '').trim().split(/\s+/)[0] || 'Driver';
}

/**
 * The WhatsApp "account approved" message, once per driver: when they are approved, and from
 * `scripts/send-driver-approved` for those approved before it existed. Off with the `driverApprovedWhatsApp` setting
 * (Admin › Engage › Automations) or without WATX_API_KEY.
 */
@Injectable()
export class DriverApprovedMessageService {
  private readonly logger = new Logger(DriverApprovedMessageService.name);
  /** One at a time: a bulk approval must stay far under Meta's 20 messages a second for our number (coexistence). */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly watx: WatxClient,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @OnEvent(DomainEvents.DriverApproved, { async: true })
  async onDriverApproved(e: DriverApprovedEvent): Promise<void> {
    if (!(await this.settings.get('driverApprovedWhatsApp'))) return;
    const sent = this.queue.then(() => this.send(e.driverId));
    this.queue = sent.catch(() => undefined);
    await sent;
  }

  /** Approved drivers who haven't had it: not blocked, deleted or a store-review number. */
  waiting(): Prisma.DriverWhereInput {
    return {
      status: DriverStatus.APPROVED,
      approvedMessageAt: null,
      user: { isBlocked: false, deletedAt: null, phone: { notIn: [...this.env.reviewPhones] } },
    };
  }

  /** Sends it unless the driver isn't [waiting]. Claimed before the send, so two calls at once send one; a refusal frees it. */
  async send(driverId: string): Promise<boolean> {
    if (!this.watx.isEnabled) return false;
    const { count } = await this.prisma.driver.updateMany({ where: { id: driverId, ...this.waiting() }, data: { approvedMessageAt: new Date() } });
    if (count === 0) return false;
    const { user } = await this.prisma.driver.findUniqueOrThrow({ where: { id: driverId }, select: { user: { select: { phone: true, name: true } } } });
    try {
      await this.watx.sendTemplate(user.phone, TEMPLATE, [firstName(user.name)], { language: LANGUAGE, headerMediaUrl: PICTURE });
      return true;
    } catch {
      // WatxClient logged why.
      this.logger.warn(`Approved message not sent to driver ${driverId}`);
      await this.prisma.driver.update({ where: { id: driverId }, data: { approvedMessageAt: null } });
      return false;
    }
  }
}
