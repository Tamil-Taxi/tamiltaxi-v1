import { Controller, ForbiddenException, Get, Header, Param, Query, StreamableFile } from '@nestjs/common';

import type { AuthUser } from '../../core/auth/auth-user.js';
import { CurrentUser } from '../../core/auth/current-user.decorator.js';
import { Public } from '../../core/auth/public.decorator.js';
import { Roles } from '../../core/auth/roles.decorator.js';
import { Role } from '../../generated/prisma/enums.js';
import { PopupQueryDto } from './dto/promo.dto.js';
import type { PopupView, Promos } from './promos.js';
import { PromosService } from './promos.service.js';

/** The rider app's splash, Home banners and popups (6j). Public: they are shown before sign-in too. */
@Public()
@Controller('promos')
export class PromosController {
  constructor(private readonly promos: PromosService) {}

  @Get()
  live(): Promise<Promos> {
    return this.promos.live();
  }

  /** The rider app's live popups where the rider is (`lat`/`lng`: their last known position; none = every-city ones). */
  @Get('popups')
  popups(@Query() q: PopupQueryDto): Promise<PopupView[]> {
    return this.promos.riderPopups(q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : null);
  }

  /** A promo's picture never changes (a new picture is a new promo), so phones keep it for a year. */
  @Get(':id/image')
  @Header('cache-control', 'public, max-age=31536000, immutable')
  @Header('x-content-type-options', 'nosniff')
  async image(@Param('id') id: string): Promise<StreamableFile> {
    const { bytes, type } = await this.promos.image(id);
    return new StreamableFile(bytes, { type, length: bytes.length });
  }
}

/** The driver app's popups (6j): for the driver's home city and status, approved or still waiting. */
@Controller()
export class DriverPopupsController {
  constructor(private readonly promos: PromosService) {}

  @Roles(Role.DRIVER)
  @Get('drivers/me/popups')
  popups(@CurrentUser() user: AuthUser): Promise<PopupView[]> {
    if (!user.driverId) throw new ForbiddenException('Register as a driver first');
    return this.promos.driverPopups(user.driverId);
  }
}
