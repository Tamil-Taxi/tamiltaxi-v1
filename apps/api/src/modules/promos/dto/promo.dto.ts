import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { AppKind, DriverStatus, PromoPlacement } from '../../../generated/prisma/enums.js';

/** Multipart sends text: a list comes as "a,b" (or repeated fields). */
const toList = ({ value }: { value: unknown }): string[] =>
  (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []).map((v) => String(v).trim()).filter(Boolean);

/** The statuses a popup can be for: only approved and waiting drivers see Home. */
export const POPUP_DRIVER_STATUSES = [DriverStatus.APPROVED, DriverStatus.PENDING] as const;

/** POST /admin/promos (multipart: these fields + `image`). */
export class CreatePromoDto {
  @IsEnum(PromoPlacement)
  placement: PromoPlacement;

  /** Popups: whose app (default PASSENGER). The splash and banners are always the rider app's. */
  @IsOptional()
  @IsIn([AppKind.PASSENGER, AppKind.DRIVER])
  app?: AppKind;

  @IsString()
  @Length(3, 80)
  title: string;

  /** Banners: where a tap goes. Popups: what the button opens (required). */
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'The link must start with https://' })
  @Length(1, 500)
  linkUrl?: string;

  /** Popups: the button's words (required). */
  @IsOptional()
  @IsString()
  @Length(1, 30)
  buttonLabel?: string;

  /** Popups: only these cities (City.id). None = every city. */
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  cityIds?: string[];

  /** Driver popups: only drivers with these statuses. None = every driver. */
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsIn(POPUP_DRIVER_STATUSES, { each: true })
  driverStatuses?: DriverStatus[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(999)
  sortOrder?: number;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;
}

/** GET /promos/popups: where the rider is (their last known position), for popups meant for one city. */
export class PopupQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  lng?: number;
}

/** PATCH /admin/promos/:id: show or hide, or move a banner or a popup. */
export class UpdatePromoDto {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  sortOrder?: number;
}
