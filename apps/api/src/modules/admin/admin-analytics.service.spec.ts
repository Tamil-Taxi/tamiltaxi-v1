import { BadRequestException } from '@nestjs/common';

import { periodOf } from './admin-analytics.service.js';

// 21:00 IST on 15 Dec 2026.
const now = new Date('2026-12-15T15:30:00.000Z');
const iso = (p: ReturnType<typeof periodOf>) => [p.start.toISOString(), p.end.toISOString(), p.days, p.unit];

describe('periodOf', () => {
  it('is today so far by the hour by default', () => {
    expect(iso(periodOf(undefined, undefined, now))).toEqual(['2026-12-14T18:30:00.000Z', now.toISOString(), 1, 'hour']);
  });

  it('takes whole IST days, the last one up to now', () => {
    expect(iso(periodOf('2026-12-14', '2026-12-14', now))).toEqual(['2026-12-13T18:30:00.000Z', '2026-12-14T18:30:00.000Z', 1, 'hour']);
    expect(iso(periodOf('2026-12-09', '2026-12-15', now))).toEqual(['2026-12-08T18:30:00.000Z', now.toISOString(), 7, 'day']);
    expect(iso(periodOf('2026-11-01', '2026-11-30', now))).toEqual(['2026-10-31T18:30:00.000Z', '2026-11-30T18:30:00.000Z', 30, 'day']);
    // A last day after today stops at now.
    expect(iso(periodOf('2026-12-01', '2026-12-31', now))).toEqual(['2026-11-30T18:30:00.000Z', now.toISOString(), 15, 'day']);
  });

  it('refuses dates that are not days, the wrong way round, ahead or longer than a year', () => {
    for (const [from, to] of [
      ['2026-02-30', '2026-03-01'],
      ['2026-12-15', '2026-12-14'],
      ['2026-12-16', '2026-12-16'],
      ['2025-12-14', '2026-12-15'],
    ] as const) {
      expect(() => periodOf(from, to, now)).toThrow(BadRequestException);
    }
    expect(periodOf('2025-12-15', '2026-12-15', now).days).toBe(366);
  });
});
