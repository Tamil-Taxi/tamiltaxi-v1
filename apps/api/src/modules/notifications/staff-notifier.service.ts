import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

import { grants, type Permission } from '../../core/auth/permissions.js';
import { DomainEvents, DriverUploadedEvent, TicketCreatedEvent } from '../../core/events/domain-events.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { AdminLevel, AppKind, KycDocType, KycStatus, Role } from '../../generated/prisma/enums.js';
import { PushService, type PushMessage } from './push.service.js';

const ALWAYS_NEEDED: readonly KycDocType[] = [KycDocType.VEHICLE_RC, KycDocType.INSURANCE];
/** Apps that report a version (0.1.2 on) also upload these and a profile photo. */
const IDENTITY_NEEDED: readonly KycDocType[] = [KycDocType.DRIVING_LICENCE, KycDocType.AADHAAR];

export interface UploadState {
  readonly appVersion: string | null;
  readonly photoFile: string | null;
  readonly pendingPhotoFile: string | null;
  readonly documents: readonly { type: KycDocType; status: KycStatus }[];
}

/**
 * Something waits for review and the driver has nothing left to upload. A new driver sends up to five files in a row:
 * staff hear once, at the last one, not five times.
 */
export function isReadyForReview(d: UploadState): boolean {
  const statusOf = (type: KycDocType): KycStatus => d.documents.find((x) => x.type === type)?.status ?? KycStatus.NOT_UPLOADED;
  const needed = d.appVersion === null ? ALWAYS_NEEDED : [...ALWAYS_NEEDED, ...IDENTITY_NEEDED];
  const isWaiting = d.pendingPhotoFile !== null || d.documents.some((x) => x.status === KycStatus.UNDER_REVIEW);
  const hasPhoto = d.appVersion === null || d.photoFile !== null || d.pendingPhotoFile !== null;
  return isWaiting && hasPhoto && needed.every((t) => statusOf(t) === KycStatus.UNDER_REVIEW || statusOf(t) === KycStatus.VERIFIED);
}

/**
 * Pushes to the internal staff app (apps/team): a driver ready to review, a new support ticket. Only owners and staff
 * whose role may open that screen get one. SOS goes through NotifierService.sosAlert. Never throws.
 */
@Injectable()
export class StaffNotifierService {
  private readonly logger = new Logger(StaffNotifierService.name);

  constructor(
    private readonly push: PushService,
    private readonly prisma: PrismaService,
  ) {}

  @OnEvent(DomainEvents.DriverUploaded, { async: true })
  onDriverUploaded(e: DriverUploadedEvent): Promise<void> {
    return this.safe('driver uploaded', async () => {
      const d = await this.prisma.driver.findUnique({
        where: { id: e.driverId },
        select: {
          appVersion: true,
          photoFile: true,
          pendingPhotoFile: true,
          vehicleModel: true,
          plate: true,
          user: { select: { name: true } },
          documents: { select: { type: true, status: true } },
        },
      });
      if (!d || !isReadyForReview(d)) return;
      await this.toStaff('drivers.view', {
        title: `Documents to verify: ${d.user.name?.trim() || 'a driver'}`,
        body: `${d.vehicleModel} · ${d.plate}`,
        channel: 'staff',
        data: { type: 'review', driverId: e.driverId },
      });
    });
  }

  @OnEvent(DomainEvents.TicketCreated, { async: true })
  onTicketCreated(e: TicketCreatedEvent): Promise<void> {
    return this.safe('ticket created', async () => {
      const t = await this.prisma.supportTicket.findUnique({
        where: { id: e.ticketId },
        select: { topic: true, description: true, user: { select: { name: true } } },
      });
      if (!t) return;
      const text = t.description.length > 140 ? `${t.description.slice(0, 137)}…` : t.description;
      await this.toStaff('support.view', {
        title: `New ticket: ${t.topic}`,
        body: `${t.user.name?.trim() || 'A user'}: ${text}`,
        channel: 'staff',
        data: { type: 'ticket', ticketId: e.ticketId },
      });
    });
  }

  private async toStaff(needed: Permission, msg: PushMessage): Promise<void> {
    const admins = await this.prisma.user.findMany({
      where: { role: Role.ADMIN, isBlocked: false, deletedAt: null },
      select: { id: true, adminLevel: true, staffRole: { select: { permissions: true } } },
    });
    for (const a of admins) {
      if (a.adminLevel === AdminLevel.OWNER || grants(a.staffRole?.permissions ?? [], needed)) this.push.toUser(a.id, AppKind.ADMIN, msg);
    }
  }

  private async safe(event: string, send: () => Promise<void>): Promise<void> {
    try {
      await send();
    } catch (e) {
      this.logger.warn(`Staff notification "${event}" not sent: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}
