import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

import { NormalizePhone } from '../../../core/validation/normalize-phone.js';

/** PUT /operator body: the name drivers see on an invite. */
export class SaveOperatorDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value))
  @IsString()
  @Length(2, 60, { message: 'Enter your name or your company name' })
  name: string;
}

/** POST /operator/invites body. */
export class InviteDriverDto {
  @NormalizePhone()
  @Matches(/^\+91[6-9]\d{9}$/, { message: 'Enter a valid 10-digit Indian mobile number' })
  phone: string;
}
