import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { IsPlate, PLATE_MESSAGE, canonicalPlate, samePlate } from './plate.js';

describe('number plates', () => {
  it('stores every spacing of a plate the same way', () => {
    expect(canonicalPlate('tn38ds4313')).toBe('TN 38 DS 4313');
    expect(canonicalPlate('TN 38DS 4313')).toBe('TN 38 DS 4313');
    expect(canonicalPlate(' TN-38-DS-4313 ')).toBe('TN 38 DS 4313');
    expect(canonicalPlate('TN81L1186')).toBe('TN 81 L 1186');
    expect(canonicalPlate('TN 22 EE0243')).toBe('TN 22 EE 0243');
    expect(canonicalPlate('TN 05 1234')).toBe('TN 05 1234');
  });

  it('takes Bharat series plates', () => {
    expect(canonicalPlate('22bh1234aa')).toBe('22 BH 1234 AA');
    expect(canonicalPlate('22 BH 1234 A')).toBe('22 BH 1234 A');
  });

  it('refuses what is not a plate', () => {
    for (const bad of ['', 'TN', 'TN 38', 'TN38 12', 'TN 38 DS 43135', '1234', 'TN 38 ABCD 1234', 'hello']) expect(canonicalPlate(bad), bad).toBeNull();
  });

  it('sees the same plate with other spacing as no change', () => {
    expect(samePlate('TN 37 AB 4521', 'tn37ab4521')).toBe(true);
    expect(samePlate('TN 37 AB 4521', 'TN 37 AB 4522')).toBe(false);
  });

  it('checks DTO plates in any spacing', () => {
    class Body {
      @IsPlate()
      plate!: string;
    }
    const ok = Object.assign(new Body(), { plate: 'tn38ds4313' });
    const bad = Object.assign(new Body(), { plate: 'TN 38' });
    expect(validateSync(ok)).toHaveLength(0);
    expect(validateSync(bad)[0].constraints).toEqual({ isPlate: PLATE_MESSAGE });
  });
});
