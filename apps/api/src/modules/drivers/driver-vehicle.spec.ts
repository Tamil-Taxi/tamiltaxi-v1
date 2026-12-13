import { describe, expect, it } from 'vitest';

import { vehicleName } from './driver-vehicle.js';

describe('vehicleName', () => {
  it('reads make and model, without the make twice', () => {
    expect(vehicleName('Honda', 'Activa 6G')).toBe('Honda Activa 6G');
    expect(vehicleName('Honda', 'Honda Activa')).toBe('Honda Activa');
    expect(vehicleName('maruti suzuki', 'Maruti Suzuki Wagon R')).toBe('Maruti Suzuki Wagon R');
    expect(vehicleName(null, 'Bajaj RE')).toBe('Bajaj RE');
    expect(vehicleName('  ', 'Bajaj RE')).toBe('Bajaj RE');
  });
});
