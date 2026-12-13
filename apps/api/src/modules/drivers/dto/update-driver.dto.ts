import { IsEnum, IsOptional, IsString, Length, Matches } from 'class-validator';

import { FuelType, Gender, WorkType } from '../../../generated/prisma/enums.js';
import { IsDriverBirthDate, IsModelYear } from '../driver-details.js';
import { IsPlate } from '../plate.js';

/** PATCH /drivers/me body (D-25 profile). Vehicle kind is fixed once registered. */
export class UpdateDriverDto {
  @IsOptional()
  @IsString()
  @Length(2, 60)
  name?: string;

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsEnum(WorkType)
  workType?: WorkType;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  vehicleModel?: string;

  @IsOptional()
  @IsString()
  @Length(0, 30)
  vehicleColor?: string;

  @IsOptional()
  @IsPlate()
  plate?: string;

  /** Driver app 0.1.6: the vehicle's maker, e.g. "Bajaj" (from the app's list, or typed under Other). */
  @IsOptional()
  @IsString()
  @Length(2, 40)
  vehicleMake?: string;

  /** Driver app 0.1.6: model year. */
  @IsOptional()
  @IsModelYear()
  vehicleYear?: number;

  @IsOptional()
  @IsEnum(FuelType)
  vehicleFuel?: FuelType;

  /** Driver app 0.1.6: "YYYY-MM-DD", 18 or older (stored on the user). */
  @IsOptional()
  @IsDriverBirthDate()
  dateOfBirth?: string;

  @IsOptional()
  @Matches(/^[\w.-]{2,}@[a-z]{2,}$/i, { message: 'Enter a valid UPI ID' })
  upiId?: string;

  /** D-06: the service city the driver works in (an active city's id; the app picks the one nearest the phone). */
  @IsOptional()
  @IsString()
  @Length(1, 40)
  cityId?: string;
}
