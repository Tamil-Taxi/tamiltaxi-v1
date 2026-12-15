import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

import { AppKind } from '../../../generated/prisma/enums.js';

/** Days an analytics page can cover, today (IST) included. */
export const ANALYTICS_DAYS = [7, 30, 90] as const;

/** GET /admin/analytics query: ?days=7|30|90 (default 30). */
export class AnalyticsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsIn(ANALYTICS_DAYS)
  days?: number;
}

/** GET /admin/analytics/sign-ins query: ?app=PASSENGER|DRIVER (default PASSENGER) &days&page&pageSize. */
export class SignInsQueryDto extends AnalyticsQueryDto {
  @IsOptional()
  @IsIn(Object.values(AppKind))
  app?: AppKind;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
