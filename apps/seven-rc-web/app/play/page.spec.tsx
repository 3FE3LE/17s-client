// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/play',
  useSearchParams: () => new URLSearchParams(),
}));

const venuesQuery = vi.hoisted(() => vi.fn());
const myReservations = vi.hoisted(() => vi.fn((): unknown[] => []));
const query = (data: unknown) => ({
  data,
  isLoading: false,
  error: null,
  refetch: vi.fn(),
});
vi.mock('@/lib/player-queries', () => ({
  usePlayerVenuesQuery: (term?: string) => {
    venuesQuery(term);
    return query([]);
  },
  usePlayerVenuePitchesQuery: () => query([]),
  usePitchAvailabilityQuery: () => query(undefined),
  useMyReservationsQuery: () => query(myReservations()),
  useCreateReservationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCancelReservationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import PlayPage from './page';

beforeEach(() => {
  venuesQuery.mockClear();
  myReservations.mockReturnValue([]);
});

describe('/play page', () => {
  it('renders the booking flow for any signed-in account, with no role', () => {
    render(<PlayPage />);

    expect(screen.queryByText('Cargando tu cuenta…')).toBeNull();
    expect(screen.getByLabelText('Buscar complejo')).toBeTruthy();
  });

  it('renders the search and the empty venue state', () => {
    render(<PlayPage />);

    expect(screen.getByLabelText('Buscar complejo')).toBeTruthy();
    expect(screen.getByText('Todavía no hay complejos publicados')).toBeTruthy();
    expect(venuesQuery).toHaveBeenCalledWith(undefined);
  });

  it('commits the trimmed search term on submit', async () => {
    render(<PlayPage />);
    await userEvent.type(screen.getByLabelText('Buscar complejo'), '  La 70  {Enter}');

    expect(venuesQuery).toHaveBeenLastCalledWith('La 70');
  });

  it('shows where to pay a pending deposit, with the holder check', () => {
    const startAt = new Date(Date.now() + 3 * 86_400_000);
    myReservations.mockReturnValue([
      {
        id: 'r1',
        status: 'pending_confirmation',
        source: 'online',
        startAt: startAt.toISOString(),
        endAt: new Date(startAt.getTime() + 3_600_000).toISOString(),
        priceMinor: 12_000_000,
        depositMinor: 6_000_000,
        paidMinor: 0,
        currency: 'COP',
        paymentStatus: 'unpaid',
        holdExpiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
        policySnapshot: {
          version: 1,
          depositPercent: 50,
          depositFromMinutes: 0,
          holdMinutes: 30,
          cancellationWindowHours: 24,
          paymentInstructions: null,
          lateCancelDeposit: 'retain',
          noShowDeposit: 'retain',
          conditionsText: null,
        },
        venue: {
          id: 'v1',
          name: 'Cancha La 70',
          timezone: 'America/Bogota',
          contactPhone: null,
          paymentInstructions: null,
        },
        pitch: { id: 'p1', name: 'Cancha 1', sportType: 'futbol-7' },
        payee: { method: 'nequi', key: '300 123 4567', holderName: 'Cancha La 70 SAS' },
      },
    ]);
    render(<PlayPage />);

    expect(screen.getByText('300 123 4567')).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('Si no es Cancha La 70 SAS');
  });
});
