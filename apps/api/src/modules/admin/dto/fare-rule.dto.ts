import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsInt, IsNumber, IsOptional, Max, Min, ValidateNested } from 'class-validator';

/** One stretch of the trip and its rate a km (fare-rules.ts `KmSlab`). */
export class KmSlabDto {
  @IsNumber()
  @Min(0)
  @Max(500)
  fromKm: number;

  @IsNumber()
  @Min(0)
  @Max(500)
  perKm: number;
}

/** PUT /admin/cities/:id/fares/:vehicleKind body. */
export class FareRuleDto {
  @IsInt()
  @Min(0)
  @Max(10_000)
  base: number;

  @IsNumber()
  @Min(0)
  @Max(500)
  perKm: number;

  /** Rates by distance, from 0 km up (omit / null = [perKm] all the way). */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => KmSlabDto)
  kmSlabs?: KmSlabDto[] | null;

  @IsNumber()
  @Min(0)
  @Max(100)
  perMin: number;

  @IsInt()
  @Min(0)
  @Max(20_000)
  minFare: number;

  /** Waiting charge per started minute after the free minutes (omit / null = the built-in rate). */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  waitPerMin?: number | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
