import { IsOptional, IsString, MaxLength } from 'class-validator';

/** GET /admin/trips/:id/nearby-drivers: [q] finds drivers by name, phone or plate instead, wherever they are. */
export class NearbyDriversQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string;
}
