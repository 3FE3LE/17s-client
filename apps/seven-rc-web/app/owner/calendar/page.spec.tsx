// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock('@17suit/module-seven-reservations-club/client', async (importActual) => ({
  ...(await importActual<object>()),
  useCurrentUserRoleQuery: () => ({ role: 'OWNER', isLoading: false }),
  useRoleGate: vi.fn(),
}));

const reservationsQuery = vi.hoisted(() => vi.fn());
const blocksQuery = vi.hoisted(() => vi.fn());
const venue = {
  id: 'v1',
  name: 'Complejo',
  slug: 'c',
  currency: 'COP',
  timezone: 'America/Bogota',
};
const pitches = [
  { id: 'p1', name: 'Cancha 1', openingHours: { '0': { openTime: '08:00', closeTime: '22:00' } } },
  { id: 'p2', name: 'Cancha 2', openingHours: {} },
];

vi.mock('@/lib/owner-queries', () => ({
  useOwnerVenuesQuery: () => ({ data: [venue], error: null }),
  useOwnerVenuePitchesQuery: () => ({ data: pitches, isLoading: false, error: null }),
  useOwnerVenueReservationsQuery: (...args: unknown[]) => {
    reservationsQuery(...args);
    return { data: [], isLoading: false, error: null };
  },
  useOwnerVenueBlocksQuery: (...args: unknown[]) => {
    blocksQuery(...args);
    return { data: [], isLoading: false, error: null };
  },
}));

import OwnerCalendarPage from './page';

beforeEach(() => {
  reservationsQuery.mockClear();
  blocksQuery.mockClear();
});

describe('owner calendar page', () => {
  it('starts on the day view with one column per pitch and a back link', () => {
    render(<OwnerCalendarPage />);
    expect(screen.getByText('Cancha 1')).toBeTruthy();
    expect(screen.getByText('Cancha 2')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Volver a mi complejo' }).getAttribute('href')).toBe(
      '/owner',
    );
    const [, from, to] = reservationsQuery.mock.calls.at(-1) as string[];
    expect(from).toBe(to);
  });

  it('fetches reservations and blocks for the same seven-day range on the week view', async () => {
    render(<OwnerCalendarPage />);
    const group = screen.getByRole('group', { name: 'Vista' });
    await userEvent.click(within(group).getByRole('button', { name: 'Semana' }));

    const [, from, to] = reservationsQuery.mock.calls.at(-1) as string[];
    const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
    expect(days).toBe(6);
    expect(blocksQuery.mock.calls.at(-1)?.slice(1)).toEqual([from, to, expect.anything()]);
    expect(screen.getByLabelText('Cancha')).toBeTruthy();
  });

  it('shows the empty state when the range has no events', () => {
    render(<OwnerCalendarPage />);
    expect(screen.getByText('Sin reservas ni bloqueos en este rango.')).toBeTruthy();
  });
});
