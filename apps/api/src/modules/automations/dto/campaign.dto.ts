import { IsDateString, IsEnum, IsIn, IsOptional, IsString, Length } from 'class-validator';

import { AppKind, CampaignTarget } from '../../../generated/prisma/enums.js';

/** POST /admin/campaigns: a push to every passenger or every driver, now or at [sendAt]. */
export class CreateCampaignDto {
  @IsString()
  @Length(1, 65)
  title: string;

  @IsString()
  @Length(1, 180)
  body: string;

  /** Whose app it goes to. Default PASSENGER. */
  @IsOptional()
  @IsIn([AppKind.PASSENGER, AppKind.DRIVER])
  app?: AppKind;

  /** The passenger screen a tap opens. Default HOME; drivers always get HOME. */
  @IsOptional()
  @IsEnum(CampaignTarget)
  target?: CampaignTarget;

  /** ISO time to send at. Absent or within the next minute = now. */
  @IsOptional()
  @IsDateString()
  sendAt?: string;
}
