import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { DomainEvents, OperatorInvitedEvent } from '../../core/events/domain-events.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import type { Operator } from '../../generated/prisma/client.js';
import type { DriverStatus, KycDocType, KycStatus, VehicleKind } from '../../generated/prisma/enums.js';
import { DriverEarningsService, type Earnings, type EarningsPeriod, periodStart } from '../drivers/driver-earnings.service.js';
import { DriverLocationService } from '../drivers/driver-location.service.js';
import { DriversService } from '../drivers/drivers.service.js';
import { UPLOAD_DOCS } from '../kyc/driver-approval.js';

/** Drivers and open invites one operator can have. */
export const MAX_OPERATOR_DRIVERS = 100;

export interface OperatorDriverView {
  readonly id: string;
  readonly name: string | null;
  readonly status: DriverStatus;
  readonly isOnline: boolean;
  readonly isOnTrip: boolean;
  /** Paused for too many cancellations until then. */
  readonly blockedUntil: Date | null;
  readonly rating: number;
  readonly vehicleKind: VehicleKind;
  readonly vehicleModel: string;
  readonly vehicleColor: string;
  readonly plate: string;
  /** Only while online. */
  readonly location: { lat: number; lng: number; at: number | null; heading: number | null } | null;
  readonly documents: { type: KycDocType; status: KycStatus; expiresOn: Date | null }[];
  readonly total: number;
  readonly rides: number;
  readonly km: number;
  readonly onlineHours: number;
}

/** One phone number: an open invite ([driver] null, nothing said about whose number it is) or a driver who accepted. */
export interface OperatorLinkView {
  readonly linkId: string;
  readonly phone: string;
  readonly invitedAt: Date;
  readonly acceptedAt: Date | null;
  readonly driver: OperatorDriverView | null;
}

/** An operator as the driver app shows them. */
export interface OperatorContact {
  readonly linkId: string;
  readonly name: string;
  readonly phone: string;
}

type OperatorTrip = Omit<Earnings['trips'][number], 'passengerName'>;
export type OperatorEarnings = Omit<Earnings, 'trips' | 'commissionSaved'> & { trips: OperatorTrip[] };

/**
 * Tamil Taxi Operator: a car owner invites drivers by phone number, and sees the car, trips, fares, documents' dates
 * and live location of those who accepted, from the moment they did. Never a passenger's name or number. The passenger
 * pays the driver; what owner and driver share is between them.
 */
@Injectable()
export class OperatorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly earnings: DriverEarningsService,
    private readonly location: DriverLocationService,
    private readonly drivers: DriversService,
    private readonly events: EventEmitter2,
  ) {}

  /** The caller's operator account; null before they gave a name. */
  async me(userId: string): Promise<{ operator: { name: string; phone: string } | null }> {
    const o = await this.prisma.operator.findUnique({ where: { userId }, select: { name: true, user: { select: { phone: true } } } });
    return { operator: o && { name: o.name, phone: o.user.phone } };
  }

  /** Makes the caller an operator, or renames them. */
  async save(userId: string, name: string): Promise<{ operator: { name: string; phone: string } | null }> {
    await this.prisma.operator.upsert({ where: { userId }, create: { userId, name }, update: { name } });
    return this.me(userId);
  }

  /** Every driver and open invite, with the accounts of [period]. */
  async overview(userId: string, period: EarningsPeriod, now = new Date()): Promise<{ items: OperatorLinkView[] }> {
    const operator = await this.operator(userId);
    const { from } = periodStart(period, now);
    const [links, sums] = await Promise.all([
      this.prisma.operatorDriver.findMany({
        where: { operatorId: operator.id },
        orderBy: { invitedAt: 'asc' },
        include: { driver: { include: { user: { select: { name: true } }, documents: { where: { type: { in: [...UPLOAD_DOCS] } }, orderBy: { type: 'asc' } } } } },
      }),
      this.prisma.$queryRaw<{ driverId: string; total: number; rides: number; km: number }[]>`
        SELECT l."driverId", COALESCE(SUM(p.fare), 0)::int AS total, COUNT(*)::int AS rides, COALESCE(SUM(p.km), 0)::float AS km
        FROM "OperatorDriver" l
        JOIN (
          SELECT "driverId", "fareTotal" AS fare, "distanceKm" AS km, "endedAt" FROM "Trip"
          WHERE status IN ('COMPLETED', 'DELIVERED') AND "endedAt" >= ${from}
          UNION ALL
          SELECT "driverId", fare, "distanceKm", "endedAt" FROM "MeterTrip" WHERE "endedAt" >= ${from}
        ) p ON p."driverId" = l."driverId" AND p."endedAt" >= l."acceptedAt"
        WHERE l."operatorId" = ${operator.id}
        GROUP BY l."driverId"`,
    ]);
    const items = await Promise.all(
      links.map(async ({ id: linkId, phone, invitedAt, acceptedAt, driver: d }): Promise<OperatorLinkView> => {
        if (!d || !acceptedAt) return { linkId, phone, invitedAt, acceptedAt: null, driver: null };
        const [fix, tripId, onlineHours] = await Promise.all([
          d.isOnline ? this.location.lastFix(d.id) : null,
          this.location.activeTrip(d.id),
          this.earnings.onlineHours(d.id, period, now, acceptedAt),
        ]);
        const sum = sums.find((s) => s.driverId === d.id);
        return {
          linkId,
          phone,
          invitedAt,
          acceptedAt,
          driver: {
            id: d.id,
            name: d.user.name,
            status: d.status,
            isOnline: d.isOnline,
            isOnTrip: tripId !== null,
            blockedUntil: d.blockedUntil && d.blockedUntil > now ? d.blockedUntil : null,
            rating: d.rating,
            vehicleKind: d.vehicleKind,
            vehicleModel: d.vehicleModel,
            vehicleColor: d.vehicleColor,
            plate: d.plate,
            location: fix,
            documents: d.documents.map(({ type, status, expiresOn }) => ({ type, status, expiresOn })),
            total: sum?.total ?? 0,
            rides: sum?.rides ?? 0,
            km: Math.round((sum?.km ?? 0) * 10) / 10,
            onlineHours,
          },
        };
      }),
    );
    return { items };
  }

  /** One driver's accounts and trips, without the passengers. */
  async driverEarnings(userId: string, driverId: string, period: EarningsPeriod): Promise<OperatorEarnings> {
    const operator = await this.operator(userId);
    const link = await this.prisma.operatorDriver.findFirst({ where: { operatorId: operator.id, driverId }, select: { acceptedAt: true } });
    if (!link?.acceptedAt) throw new NotFoundException('This driver is not in your list');
    const { trips, commissionSaved: _saved, ...rest } = await this.earnings.summary(driverId, period, new Date(), link.acceptedAt);
    return { ...rest, trips: trips.map(({ passengerName: _name, ...t }) => t) };
  }

  /** The answer is the same whether or not the number is a driver's. */
  async invite(userId: string, phone: string): Promise<{ linkId: string }> {
    const operator = await this.operator(userId);
    const existing = await this.prisma.operatorDriver.findUnique({ where: { operatorId_phone: { operatorId: operator.id, phone } } });
    if (existing) throw new ConflictException(existing.acceptedAt ? 'This driver is already in your list' : 'You already invited this number');
    if ((await this.prisma.operatorDriver.count({ where: { operatorId: operator.id } })) >= MAX_OPERATOR_DRIVERS) {
      throw new ConflictException(`You can have up to ${MAX_OPERATOR_DRIVERS} drivers. Contact support for more`);
    }
    const { id } = await this.prisma.operatorDriver.create({ data: { operatorId: operator.id, phone }, select: { id: true } });
    this.events.emit(DomainEvents.OperatorInvited, new OperatorInvitedEvent(id));
    return { linkId: id };
  }

  /** The operator takes a driver (or an open invite) off their list. */
  async remove(userId: string, linkId: string): Promise<void> {
    const operator = await this.operator(userId);
    const link = await this.prisma.operatorDriver.findFirst({ where: { id: linkId, operatorId: operator.id } });
    if (!link) throw new NotFoundException('This driver is not in your list');
    await this.unlink(link.id, link.driverId);
  }

  /** For the driver app: who the driver drives for, and the invites waiting for their number. */
  async forDriver(driverId: string): Promise<{ current: (OperatorContact & { acceptedAt: Date }) | null; invites: OperatorContact[] }> {
    const { phone } = await this.driverUser(driverId);
    const links = await this.prisma.operatorDriver.findMany({
      where: { OR: [{ driverId }, { phone, driverId: null }] },
      orderBy: { invitedAt: 'desc' },
      include: { operator: { select: { name: true, user: { select: { phone: true, isBlocked: true } } } } },
    });
    const contact = (l: (typeof links)[number]): OperatorContact => ({ linkId: l.id, name: l.operator.name, phone: l.operator.user.phone });
    const current = links.find((l) => l.driverId === driverId);
    return {
      current: current?.acceptedAt ? { ...contact(current), acceptedAt: current.acceptedAt } : null,
      invites: links.filter((l) => !l.driverId && !l.operator.user.isBlocked).map(contact),
    };
  }

  /** The driver accepts an invite to their own number: from now on the operator sees their work. */
  async accept(driverId: string, linkId: string): Promise<void> {
    const { phone } = await this.driverUser(driverId);
    try {
      const { count } = await this.prisma.operatorDriver.updateMany({ where: { id: linkId, phone, driverId: null }, data: { driverId, acceptedAt: new Date() } });
      if (!count) throw new NotFoundException('This invite was withdrawn');
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('Leave your current car owner first');
      throw e;
    }
  }

  /** The driver declines an invite, or leaves the operator. */
  async leave(driverId: string, linkId: string): Promise<void> {
    const { phone } = await this.driverUser(driverId);
    const link = await this.prisma.operatorDriver.findFirst({ where: { id: linkId, OR: [{ driverId }, { phone, driverId: null }] } });
    if (!link) return;
    await this.unlink(link.id, link.driverId);
  }

  /** Ends a link. A driver on the operator's shared car goes offline (unless on a trip): it isn't theirs to drive now. */
  private async unlink(linkId: string, driverId: string | null): Promise<void> {
    await this.prisma.operatorDriver.deleteMany({ where: { id: linkId } });
    if (!driverId) return;
    const driver = await this.prisma.driver.findUnique({ where: { id: driverId }, select: { isOnline: true, vehicle: { select: { ownerId: true, _count: { select: { drivers: true } } } } } });
    const isOnSharedCar = !!driver?.vehicle && driver.vehicle.ownerId !== driverId && driver.vehicle._count.drivers > 1;
    if (driver?.isOnline && isOnSharedCar && !(await this.location.activeTrip(driverId))) await this.drivers.goOffline(driverId);
  }

  private async operator(userId: string): Promise<Operator> {
    const operator = await this.prisma.operator.findUnique({ where: { userId } });
    if (!operator) throw new ForbiddenException('Add your name first');
    return operator;
  }

  private async driverUser(driverId: string): Promise<{ phone: string }> {
    return (await this.prisma.driver.findUniqueOrThrow({ where: { id: driverId }, select: { user: { select: { phone: true } } } })).user;
  }
}
