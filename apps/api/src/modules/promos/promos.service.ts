import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../core/prisma/prisma.service.js';
import type { UploadedBlob } from '../../core/storage/file-storage.service.js';
import { AppKind, type DriverStatus, PromoPlacement } from '../../generated/prisma/enums.js';
import { GeoService } from '../geo/geo.service.js';
import type { CreatePromoDto, UpdatePromoDto } from './dto/promo.dto.js';
import {
  MAX_PROMO_BYTES,
  pickPopups,
  pickPromos,
  sniffImageType,
  toView,
  type PopupView,
  type PopupViewer,
  type PromoRow,
  type PromoView,
  type Promos,
} from './promos.js';

/** Every column but the picture's bytes. */
const ROW = {
  id: true,
  placement: true,
  app: true,
  title: true,
  linkUrl: true,
  buttonLabel: true,
  cityIds: true,
  driverStatuses: true,
  sortOrder: true,
  isActive: true,
  startsAt: true,
  endsAt: true,
  createdAt: true,
} as const;

/** An admin list row: the app's view plus what the admin sees and changes. */
export interface AdminPromo extends PromoView {
  readonly placement: PromoPlacement;
  readonly app: AppKind;
  readonly buttonLabel: string | null;
  readonly cityIds: readonly string[];
  readonly driverStatuses: readonly DriverStatus[];
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly createdAt: string;
}

/** The rider app's splash and Home banners, and popups in both apps (6j). */
@Injectable()
export class PromosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geo: GeoService,
  ) {}

  async live(now = new Date()): Promise<Promos> {
    const rows = await this.prisma.promo.findMany({
      where: { placement: { in: [PromoPlacement.SPLASH, PromoPlacement.BANNER] }, isActive: true, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      select: ROW,
    });
    return pickPromos(rows, now);
  }

  /** The rider app's popups for where the rider is ([point]: their last known position; none = every-city ones only). */
  async riderPopups(point: { lat: number; lng: number } | null, now = new Date()): Promise<PopupView[]> {
    const cityId = point ? ((await this.geo.locate(point).catch(() => null))?.cityId ?? null) : null;
    return this.popups({ app: AppKind.PASSENGER, cityId }, now);
  }

  /** The driver app's popups for this driver: their home city and status. */
  async driverPopups(driverId: string, now = new Date()): Promise<PopupView[]> {
    const d = await this.prisma.driver.findUnique({ where: { id: driverId }, select: { cityId: true, status: true } });
    if (!d) throw new NotFoundException('Driver not found');
    return this.popups({ app: AppKind.DRIVER, cityId: d.cityId, driverStatus: d.status }, now);
  }

  private async popups(viewer: PopupViewer, now: Date): Promise<PopupView[]> {
    const rows = await this.prisma.promo.findMany({
      where: { placement: PromoPlacement.POPUP, app: viewer.app, isActive: true, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      select: ROW,
    });
    return pickPopups(rows, viewer, now);
  }

  async image(id: string): Promise<{ bytes: Uint8Array; type: string }> {
    const p = await this.prisma.promo.findUnique({ where: { id }, select: { image: true, imageType: true } });
    if (!p) throw new NotFoundException('Picture not found');
    return { bytes: p.image, type: p.imageType };
  }

  async list(): Promise<AdminPromo[]> {
    const rows = await this.prisma.promo.findMany({ select: ROW, orderBy: [{ placement: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }] });
    return rows.map(toAdmin);
  }

  async create(dto: CreatePromoDto, file: UploadedBlob | undefined): Promise<AdminPromo> {
    if (!file?.buffer?.length) throw new BadRequestException('Attach the picture');
    if (file.size > MAX_PROMO_BYTES) throw new BadRequestException('The picture is larger than 2 MB');
    const imageType = sniffImageType(file.buffer);
    if (!imageType) throw new BadRequestException('Upload a JPG, PNG or WebP picture');
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : new Date();
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if (endsAt && endsAt <= startsAt) throw new BadRequestException('The end must be after the start');
    const isBanner = dto.placement === PromoPlacement.BANNER;
    const isPopup = dto.placement === PromoPlacement.POPUP;
    const app = isPopup ? (dto.app ?? AppKind.PASSENGER) : AppKind.PASSENGER;
    // A splash is never tapped (it is gone in 2 s) and has no place in the banner row.
    const linkUrl = isBanner || isPopup ? dto.linkUrl?.trim() || null : null;
    const buttonLabel = isPopup ? dto.buttonLabel?.trim() || null : null;
    if (isPopup && (!linkUrl || !buttonLabel)) throw new BadRequestException('A popup needs its button text and link');
    const cityIds = isPopup ? [...new Set(dto.cityIds ?? [])] : [];
    if (cityIds.length && (await this.prisma.city.count({ where: { id: { in: cityIds } } })) !== cityIds.length) {
      throw new BadRequestException('Choose cities from the list');
    }
    const row = await this.prisma.promo.create({
      data: {
        placement: dto.placement,
        app,
        title: dto.title.trim(),
        image: new Uint8Array(file.buffer),
        imageType,
        linkUrl,
        buttonLabel,
        cityIds,
        driverStatuses: isPopup && app === AppKind.DRIVER ? [...new Set(dto.driverStatuses ?? [])] : [],
        sortOrder: isBanner || isPopup ? (dto.sortOrder ?? 0) : 0,
        startsAt,
        endsAt,
      },
      select: ROW,
    });
    return toAdmin(row);
  }

  async update(id: string, dto: UpdatePromoDto): Promise<AdminPromo> {
    await this.exists(id);
    const row = await this.prisma.promo.update({ where: { id }, data: dto, select: ROW });
    return toAdmin(row);
  }

  async remove(id: string): Promise<void> {
    await this.exists(id);
    await this.prisma.promo.delete({ where: { id } });
  }

  private async exists(id: string): Promise<void> {
    if (!(await this.prisma.promo.findUnique({ where: { id }, select: { id: true } }))) throw new NotFoundException('Picture not found');
  }
}

function toAdmin(p: PromoRow): AdminPromo {
  return {
    ...toView(p),
    placement: p.placement,
    app: p.app,
    buttonLabel: p.buttonLabel,
    cityIds: p.cityIds,
    driverStatuses: p.driverStatuses,
    sortOrder: p.sortOrder,
    isActive: p.isActive,
    createdAt: p.createdAt.toISOString(),
  };
}
