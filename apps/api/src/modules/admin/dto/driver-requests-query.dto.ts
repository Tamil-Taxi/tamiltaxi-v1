import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

import { REQUEST_PERIODS, REQUEST_SHOWS, type RequestPeriod, type RequestShow } from '../driver-requests.js';

export class DriverRequestsQueryDto {
  @IsOptional()
  @IsIn(REQUEST_PERIODS)
  period?: RequestPeriod;

  @IsOptional()
  @IsIn(REQUEST_SHOWS)
  show?: RequestShow;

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
