import { requestsSince, requestsWhere, requestView } from './driver-requests.js';

const at = (s: number): Date => new Date(Date.UTC(2026, 11, 28, 6, 0, s));

type Row = Parameters<typeof requestView>[1];
const row = (over: Partial<Omit<Row, 'trip'>> = {}, trip: Partial<Row['trip']> = {}): Row => ({
  id: 'o1',
  offeredAt: at(0),
  answeredAt: at(6),
  outcome: 'ACCEPTED',
  pickupKm: 2.5,
  pickupEtaMin: 7,
  byId: null,
  trip: { id: 't1', kind: 'RIDE', vehicleKind: 'SCOOTY', status: 'COMPLETED', pickupName: 'A', dropName: 'B', fareTotal: 58, driverId: 'd1', cancellations: [], ...trip },
  ...over,
});

describe('driver requests', () => {
  it('starts today at IST midnight, and week and month 7 and 30 days back', () => {
    const now = new Date('2026-12-28T06:00:00Z');
    expect(requestsSince('today', now)).toEqual(new Date('2026-12-27T18:30:00Z'));
    expect(requestsSince('week', now)).toEqual(new Date('2026-12-21T06:00:00Z'));
    expect(requestsSince('month', now)).toEqual(new Date('2026-11-28T06:00:00Z'));
    expect(requestsSince('all', now)).toBeNull();
  });

  it('keeps open requests in all, and leaves the period out for all time', () => {
    expect(requestsWhere('d1', 'all', null)).toEqual({ driverId: 'd1', OR: [{ outcome: null }, { outcome: { notIn: ['SKIPPED_BUSY', 'SKIPPED_FULL'] } }] });
    expect(requestsWhere('d1', 'declined', at(0))).toEqual({ driverId: 'd1', offeredAt: { gte: at(0) }, outcome: 'DECLINED' });
  });

  it('shows what became of the trip for this driver', () => {
    expect(requestView('d1', row())).toMatchObject({ outcome: 'ACCEPTED', answerSeconds: 6, isByHand: false, cancelled: null, trip: { status: 'COMPLETED', isWithOther: false } });
    // They dropped it and another driver finished it.
    const dropped = requestView('d1', row({}, { driverId: 'd2', cancellations: [{ by: 'DRIVER', code: 'OTHER' }] }));
    expect(dropped).toMatchObject({ cancelled: { by: 'DRIVER' }, trip: { isWithOther: true } });
    expect(dropped.trip).not.toHaveProperty('driverId');
  });

  it('closes a request the log left open once the trip stopped searching', () => {
    const open = { outcome: null, answeredAt: null };
    expect(requestView('d1', row(open, { status: 'SEARCHING', driverId: null }))).toMatchObject({ outcome: null, answerSeconds: null });
    expect(requestView('d1', row(open, { status: 'CANCELLED', driverId: null })).outcome).toBe('CLOSED');
  });
});
