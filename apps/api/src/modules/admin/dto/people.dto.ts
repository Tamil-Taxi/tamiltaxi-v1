import { IsEnum, IsIn, IsOptional, IsString, Length, Matches, ValidateIf } from 'class-validator';

import { FuelType, Gender, VehicleKind, WorkType } from '../../../generated/prisma/enums.js';
import { IsDriverBirthDate, IsModelYear } from '../../drivers/driver-details.js';
import { IsPlate } from '../../drivers/plate.js';
import { DRIVER_VEHICLE_KINDS } from '../../drivers/vehicle-match.js';

/** POST /admin/users/:id/notes body. */
export class CreateNoteDto {
  @IsString()
  @Length(2, 1000)
  body: string;
}

/** POST /admin/users/:id/message body: a push to this person's phone. */
export class MessageDto {
  @IsString()
  @Length(3, 65)
  title: string;

  @IsString()
  @Length(3, 240)
  body: string;

  /** Which app gets it (default: the driver app for drivers, the rider app otherwise). */
  @IsOptional()
  @IsIn(['DRIVER', 'PASSENGER', 'BOTH'])
  app?: 'DRIVER' | 'PASSENGER' | 'BOTH';
}

/** POST /admin/users/:id/ride-otp body: a new ride OTP for the rider (random when [otp] is left out). */
export class RideOtpDto {
  @IsOptional()
  @Matches(/^[1-9]\d{3}$/, { message: 'Enter 4 digits, not starting with 0' })
  otp?: string;
}

/** PATCH /admin/drivers/:id/profile body: fix a driver's details for them (support calls). */
export class AdminDriverProfileDto {
  /** Only while the driver is offline (live locations are indexed per vehicle). */
  @IsOptional()
  @IsIn(DRIVER_VEHICLE_KINDS, { message: 'Choose a vehicle a driver drives (not a parcel tier)' })
  vehicleKind?: VehicleKind;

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

  @IsOptional()
  @IsString()
  @Length(2, 40)
  vehicleMake?: string;

  @IsOptional()
  @IsModelYear()
  vehicleYear?: number;

  @IsOptional()
  @IsEnum(FuelType)
  vehicleFuel?: FuelType;

  /** The driver changes these only while pending; support changes them any time. */
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  /** "YYYY-MM-DD", 18 or older (as on the licence). */
  @IsOptional()
  @IsDriverBirthDate()
  dateOfBirth?: string;

  @IsOptional()
  @Matches(/^[\w.-]{2,}@[a-z]{2,}$/i, { message: 'Enter a valid UPI ID' })
  upiId?: string;

  /** Home city (City.id); null = none. */
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @Length(1, 60)
  cityId?: string | null;
}
