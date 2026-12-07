// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/play',
  useSearchParams: () => new URLSearchParams(),
}));

// A legacy role read would return none: /play must not depend on it any more.
vi.mock('@17suit/module-seven-reservations-club/client', () => ({
  useCurrentUserRoleQuery: () => ({ role: null, isLoading: false }),
  useRoleGate: vi.fn(),
}));

const venuesQuery = vi.hoisted(() => vi.fn());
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
  useMyReservationsQuery: () => query([]),
  useCreateReservationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCancelReservationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import PlayPage from './page';

beforeEach(() => {
  venuesQuery.mockClear();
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
});
