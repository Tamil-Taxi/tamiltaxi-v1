import { IsString, Length } from 'class-validator';

/** POST /admin/trips/:id/offer and /assign: the driver to send or give the trip to. */
export class TripOfferDto {
  @IsString()
  @Length(1, 64)
  driverId: string;
}
