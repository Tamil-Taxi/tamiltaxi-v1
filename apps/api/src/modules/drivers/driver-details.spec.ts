import { describe, expect, it } from 'vitest';

import { isDriverBirthDate, isModelYear, parseDay } from './driver-details.js';

const today = new Date('2026-12-13T10:00:00Z');

describe('parseDay', () => {
  it('reads real calendar days only', () => {
    expect(parseDay('2000-02-29')?.toISOString()).toBe('2000-02-29T00:00:00.000Z');
    expect(parseDay('2001-02-29')).toBeNull();
    expect(parseDay('2001-13-01')).toBeNull();
    expect(parseDay('13/12/2001')).toBeNull();
    expect(parseDay('2001-12-13T00:00:00Z')).toBeNull();
  });
});

describe('isDriverBirthDate', () => {
  it('needs 18 years by today, counted to the day', () => {
    expect(isDriverBirthDate('2008-12-13', today)).toBe(true);
    expect(isDriverBirthDate('2008-12-14', today)).toBe(false);
    expect(isDriverBirthDate('1990-05-20', today)).toBe(true);
  });

  it('refuses ages over 100, bad days and non-strings', () => {
    expect(isDriverBirthDate('1926-12-13', today)).toBe(false);
    expect(isDriverBirthDate('1926-12-14', today)).toBe(true);
    expect(isDriverBirthDate('1990-02-30', today)).toBe(false);
    expect(isDriverBirthDate(19900520, today)).toBe(false);
    expect(isDriverBirthDate(undefined, today)).toBe(false);
  });
});

describe('isModelYear', () => {
  it('takes whole years from 1980 to next year', () => {
    expect(isModelYear(1980, today)).toBe(true);
    expect(isModelYear(2027, today)).toBe(true);
    expect(isModelYear(2028, today)).toBe(false);
    expect(isModelYear(1979, today)).toBe(false);
    expect(isModelYear(2020.5, today)).toBe(false);
    expect(isModelYear('2020', today)).toBe(false);
  });
});
