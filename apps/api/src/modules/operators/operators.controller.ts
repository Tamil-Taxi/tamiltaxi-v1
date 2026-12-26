import { Body, Controller, Delete, ForbiddenException, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';

import type { AuthUser } from '../../core/auth/auth-user.js';
import { CurrentUser } from '../../core/auth/current-user.decorator.js';
import { Roles } from '../../core/auth/roles.decorator.js';
import { LIMITS, RateLimit } from '../../core/rate-limit/rate-limit.decorator.js';
import { Role } from '../../generated/prisma/enums.js';
import { EarningsQueryDto } from '../drivers/dto/earnings-query.dto.js';
import { InviteDriverDto, SaveOperatorDto } from './dto/operator.dto.js';
import { type OperatorEarnings, OperatorsService } from './operators.service.js';

type OperatorMe = Awaited<ReturnType<OperatorsService['me']>>;

/** The Tamil Taxi Operator app (car owners). Any signed-in user may become one; each sees only their own drivers. */
@Controller('operator')
export class OperatorsController {
  constructor(private readonly operators: OperatorsService) {}

  @Get()
  me(@CurrentUser() user: AuthUser): Promise<OperatorMe> {
    return this.operators.me(user.userId);
  }

  @Put()
  save(@CurrentUser() user: AuthUser, @Body() body: SaveOperatorDto): Promise<OperatorMe> {
    return this.operators.save(user.userId, body.name);
  }

  /** ?period=today|week|month. */
  @Get('drivers')
  overview(@CurrentUser() user: AuthUser, @Query() q: EarningsQueryDto): ReturnType<OperatorsService['overview']> {
    return this.operators.overview(user.userId, q.period ?? 'today');
  }

  @Get('drivers/:driverId/earnings')
  earnings(@CurrentUser() user: AuthUser, @Param('driverId') driverId: string, @Query() q: EarningsQueryDto): Promise<OperatorEarnings> {
    return this.operators.driverEarnings(user.userId, driverId, q.period ?? 'today');
  }

  @Post('invites')
  @RateLimit(LIMITS.operatorInvite)
  invite(@CurrentUser() user: AuthUser, @Body() body: InviteDriverDto): Promise<{ linkId: string }> {
    return this.operators.invite(user.userId, body.phone);
  }

  /** Takes a driver off the list, or withdraws an invite. */
  @Delete('links/:linkId')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('linkId') linkId: string): Promise<void> {
    return this.operators.remove(user.userId, linkId);
  }
}

/** The driver app's side: the car owner a driver drives for, and invites to their number. */
@Roles(Role.DRIVER)
@Controller('drivers/me/operator')
export class DriverOperatorController {
  constructor(private readonly operators: OperatorsService) {}

  @Get()
  get(@CurrentUser() user: AuthUser): ReturnType<OperatorsService['forDriver']> {
    return this.operators.forDriver(DriverOperatorController.driverId(user));
  }

  @Post(':linkId/accept')
  @HttpCode(204)
  accept(@CurrentUser() user: AuthUser, @Param('linkId') linkId: string): Promise<void> {
    return this.operators.accept(DriverOperatorController.driverId(user), linkId);
  }

  /** Declines an invite, or leaves the car owner. */
  @Delete(':linkId')
  @HttpCode(204)
  leave(@CurrentUser() user: AuthUser, @Param('linkId') linkId: string): Promise<void> {
    return this.operators.leave(DriverOperatorController.driverId(user), linkId);
  }

  private static driverId(user: AuthUser): string {
    if (!user.driverId) throw new ForbiddenException('Register as a driver first');
    return user.driverId;
  }
}
