import { describe, expect, it } from 'vitest';
import {
  PENDING_BOOKING_MAX_AGE_MS,
  addDaysToDateKey,
  parsePendingBooking,
  pendingBookingRouteParams,
  type PendingBooking,
} from './pending-booking';

const NOW = Date.parse('2026-12-07T15:00:00.000Z');
const pick: PendingBooking = {
  version: 1,
  slug: 'cancha-la-70',
  venueParams: { venueId: 'v1', vName: 'Cancha La 70', vTz: 'America/Bogota' },
  pitchId: 'p1',
  date: '2026-12-07',
  startAt: '2026-12-07T23:00:00.000Z',
  savedAt: NOW - 60_000,
};

describe('parsePendingBooking', () => {
  it('reads a recent pick for a slot still ahead', () => {
    expect(parsePendingBooking(JSON.stringify(pick), NOW)).toEqual(pick);
  });

  it('drops missing, broken, expired, already started or venue-less picks', () => {
    expect(parsePendingBooking(null, NOW)).toBeNull();
    expect(parsePendingBooking('{nope', NOW)).toBeNull();
    expect(parsePendingBooking(JSON.stringify({ ...pick, version: 2 }), NOW)).toBeNull();
    expect(
      parsePendingBooking(
        JSON.stringify({ ...pick, savedAt: NOW - PENDING_BOOKING_MAX_AGE_MS - 1 }),
        NOW,
      ),
    ).toBeNull();
    expect(
      parsePendingBooking(JSON.stringify({ ...pick, startAt: '2026-12-07T14:00:00.000Z' }), NOW),
    ).toBeNull();
    expect(parsePendingBooking(JSON.stringify({ ...pick, venueParams: {} }), NOW)).toBeNull();
  });
});

describe('pendingBookingRouteParams', () => {
  it('opens the booking screen with venue, court, day and slot preselected', () => {
    expect(pendingBookingRouteParams(pick)).toEqual({
      venueId: 'v1',
      vName: 'Cancha La 70',
      vTz: 'America/Bogota',
      pitchId: 'p1',
      date: '2026-12-07',
      startAt: '2026-12-07T23:00:00.000Z',
    });
  });
});

describe('addDaysToDateKey', () => {
  it('walks the calendar across months and years', () => {
    expect(addDaysToDateKey('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysToDateKey('2026-02-28', 1)).toBe('2026-03-01');
  });
});
