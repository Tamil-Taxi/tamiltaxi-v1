import { ValidateBy } from 'class-validator';

// Indian number plates in one form, whatever the spacing typed: "tn38ds4313", "TN 38DS 4313" and "TN-38-DS-4313" are
// all "TN 38 DS 4313"; Bharat series "22bh1234aa" is "22 BH 1234 AA". Stored that way, so the same plate can't be
// registered twice with other spacing and every list shows plates alike.

/** State, RTO, series letters, number. */
const STANDARD = /^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/;
/** Old plates without series letters: state, RTO, a 4-digit number ("TN 05 1234"; "TN 38" alone is not a plate). */
const NO_SERIES = /^([A-Z]{2})(\d{1,2})(\d{4})$/;
/** Bharat series: year, BH, number, letters. */
const BHARAT = /^(\d{2})(BH)(\d{4})([A-Z]{1,2})$/;

export const PLATE_MESSAGE = 'Enter a valid number plate, like TN 38 DS 4313';

/** The plate in its standard form, or null when it isn't an Indian plate. */
export function canonicalPlate(input: string): string | null {
  const squeezed = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = BHARAT.exec(squeezed) ?? STANDARD.exec(squeezed) ?? NO_SERIES.exec(squeezed);
  return m ? m.slice(1).filter(Boolean).join(' ') : null;
}

/** "TN 37 AB 4521" and "tn37ab4521" are the same plate. */
export function samePlate(a: string, b: string): boolean {
  return (canonicalPlate(a) ?? a.toUpperCase()) === (canonicalPlate(b) ?? b.toUpperCase());
}

/** DTO check: any spacing of a valid plate ([canonicalPlate] stores it). */
export function IsPlate(): PropertyDecorator {
  return ValidateBy({
    name: 'isPlate',
    validator: { validate: (value: unknown) => typeof value === 'string' && canonicalPlate(value) !== null, defaultMessage: () => PLATE_MESSAGE },
  });
}
