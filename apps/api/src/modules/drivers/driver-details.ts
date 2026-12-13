import { ValidateBy } from 'class-validator';

/** Youngest age to drive with Tamil Taxi. */
export const MIN_DRIVER_AGE = 18;
export const BIRTH_DATE_MESSAGE = `Enter your date of birth: you must be ${MIN_DRIVER_AGE} or older`;
export const MODEL_YEAR_MESSAGE = 'Choose the year your vehicle was made';
const OLDEST_MODEL_YEAR = 1980;

/** "YYYY-MM-DD" as a calendar date (UTC midnight), or null when it isn't one (e.g. "2001-02-30"). */
export function parseDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const day = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value) ? day : null;
}

/** A birth date ("YYYY-MM-DD") of someone [MIN_DRIVER_AGE] to 100 years old on [today]. */
export function isDriverBirthDate(value: unknown, today = new Date()): boolean {
  const day = typeof value === 'string' ? parseDay(value) : null;
  if (!day) return false;
  const years = (y: number) => new Date(Date.UTC(today.getUTCFullYear() - y, today.getUTCMonth(), today.getUTCDate()));
  return day <= years(MIN_DRIVER_AGE) && day > years(100);
}

/** A vehicle's model year: [OLDEST_MODEL_YEAR] to next year (new models go on sale before their year). */
export function isModelYear(value: unknown, today = new Date()): boolean {
  return Number.isInteger(value) && (value as number) >= OLDEST_MODEL_YEAR && (value as number) <= today.getUTCFullYear() + 1;
}

export function IsDriverBirthDate(): PropertyDecorator {
  return ValidateBy({ name: 'isDriverBirthDate', validator: { validate: (v: unknown) => isDriverBirthDate(v), defaultMessage: () => BIRTH_DATE_MESSAGE } });
}

export function IsModelYear(): PropertyDecorator {
  return ValidateBy({ name: 'isModelYear', validator: { validate: (v: unknown) => isModelYear(v), defaultMessage: () => MODEL_YEAR_MESSAGE } });
}
