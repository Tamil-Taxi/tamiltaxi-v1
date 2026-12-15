import { Controller, Get, Query } from '@nestjs/common';

import { Needs } from '../../core/auth/permissions.js';
import { Roles } from '../../core/auth/roles.decorator.js';
import { AppKind, Role } from '../../generated/prisma/enums.js';
import { AdminAnalyticsService, type Analytics, type SignInRow } from './admin-analytics.service.js';
import type { Paged } from './admin.types.js';
import { AnalyticsQueryDto, SignInsQueryDto } from './dto/analytics-query.dto.js';

/** Admin › Analytics: sign-ins to both apps, how far new people get, and trips over time. */
@Roles(Role.ADMIN)
@Needs('analytics')
@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(private readonly analytics: AdminAnalyticsService) {}

  /** ?days=7|30|90 (default 30), each total with the same length of time before it. */
  @Get()
  overview(@Query() q: AnalyticsQueryDto): Promise<Analytics> {
    return this.analytics.overview(q.days ?? 30);
  }

  /** Who signed in to one app, newest first: ?app=PASSENGER (default) | DRIVER &days&page&pageSize. */
  @Get('sign-ins')
  signIns(@Query() q: SignInsQueryDto): Promise<Paged<SignInRow>> {
    return this.analytics.signIns({ app: q.app ?? AppKind.PASSENGER, days: q.days ?? 30, page: q.page ?? 1, pageSize: q.pageSize ?? 20 });
  }
}
