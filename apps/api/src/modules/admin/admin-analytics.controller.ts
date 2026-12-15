import { Controller, Get, Query } from '@nestjs/common';

import { Needs } from '../../core/auth/permissions.js';
import { Roles } from '../../core/auth/roles.decorator.js';
import { Role } from '../../generated/prisma/enums.js';
import { AdminAnalyticsService, type Analytics } from './admin-analytics.service.js';
import { AnalyticsQueryDto } from './dto/analytics-query.dto.js';

/** Admin › Analytics: how many new people the apps get, how far they get, and trips over time. */
@Roles(Role.ADMIN)
@Needs('analytics')
@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(private readonly analytics: AdminAnalyticsService) {}

  /** ?from&to (IST dates, default today), each total with the same length of time before it. */
  @Get()
  overview(@Query() q: AnalyticsQueryDto): Promise<Analytics> {
    return this.analytics.overview(q.from, q.to);
  }
}
