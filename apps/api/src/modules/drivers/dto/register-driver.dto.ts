import { IsEnum, IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';

import { FuelType, Gender, VehicleKind, WorkType } from '../../../generated/prisma/enums.js';
import { IsDriverBirthDate, IsModelYear } from '../driver-details.js';
import { IsPlate } from '../plate.js';
import { DRIVER_VEHICLE_KINDS } from '../vehicle-match.js';

/** POST /drivers body (D-04 … D-06). */
export class RegisterDriverDto {
  @IsString()
  @Length(2, 60)
  name: string;

  @IsEnum(WorkType)
  workType: WorkType;

  /** Any vehicle except booking tiers (Parcel on Scooty, Parcel on Auto). */
  @IsIn(DRIVER_VEHICLE_KINDS, { message: 'Choose your vehicle' })
  vehicleKind: VehicleKind;

  @IsString()
  @Length(2, 60)
  vehicleModel: string;

  @IsString()
  @Length(0, 30)
  vehicleColor: string;

  /** Indian plate in any spacing, e.g. "tn37ab4521"; stored as "TN 37 AB 4521" (plate.ts). */
  @IsPlate()
  plate: string;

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

  @Matches(/^[\w.-]{2,}@[a-z]{2,}$/i, { message: 'Enter a valid UPI ID' })
  upiId: string;

  /** D-06 gender (stored on the user). FEMALE drivers get Butterfly (women-only) requests. */
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  /** D-06: the service city the driver works in (an active city's id; the app picks the one nearest the phone). */
  @IsOptional()
  @IsString()
  @Length(1, 40)
  cityId?: string;
}
