// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ReservationDetails } from './reservation-details';
import type { VenueReservation } from '@/lib/owner-queries';

function reservation(overrides: Partial<VenueReservation> = {}): VenueReservation {
  return {
    id: 'r1',
    status: 'confirmed',
    startAt: '2026-10-09T20:00:00.000Z',
    endAt: '2026-10-09T21:00:00.000Z',
    customerName: 'Ana',
    customerPhone: '+573001234567',
    pitch: { name: 'Cancha 1' },
    currency: 'COP',
    priceMinor: 0,
    paidMinor: 0,
    depositMinor: 0,
    invitedCount: 0,
    notes: null,
    holdExpiresAt: null,
    ...overrides,
  } as unknown as VenueReservation;
}

describe('ReservationDetails', () => {
  it('shows the phone grouped for reading and dials the raw number', () => {
    render(
      <ReservationDetails
        reservation={reservation()}
        timeZone="America/Bogota"
        now={Date.parse('2026-10-09T12:00:00.000Z')}
      />,
    );
    const link = screen.getByRole('link', { name: '+57 300 123 4567' });
    expect(link.getAttribute('href')).toBe('tel:+573001234567');
  });
});
