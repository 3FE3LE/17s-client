// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/owner',
  useSearchParams: () => new URLSearchParams('view=bookings'),
}));

const cancelSpy = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const fixtures = vi.hoisted(() => {
  const tomorrow = new Date(Date.now() + 26 * 3_600_000);
  tomorrow.setUTCMinutes(0, 0, 0);
  return {
    venue: {
      id: 'v1',
      name: 'Canchas UX',
      slug: 'canchas-ux',
      timezone: 'America/Bogota',
      currency: 'COP',
      bookingHorizonDays: 14,
      isPublished: true,
      readiness: { ready: true, missing: [], pitches: [] },
    },
    pitch: { id: 'p1', name: 'Cancha 1', sportType: 'futbol_5', isActive: true },
    reservation: {
      id: 'r1',
      pitchId: 'p1',
      status: 'confirmed',
      startAt: tomorrow.toISOString(),
      endAt: new Date(tomorrow.getTime() + 3_600_000).toISOString(),
      customerName: 'Ana',
      customerPhone: null,
      currency: 'COP',
      priceMinor: 0,
      paidMinor: 0,
      depositMinor: 0,
      invitedCount: 0,
      notes: null,
      holdExpiresAt: null,
      seriesId: null,
      source: 'owner',
      paymentStatus: 'unpaid',
      pitch: { name: 'Cancha 1' },
      policySnapshot: { cancellationWindowHours: 24, lateCancelDeposit: 'retain' },
    },
  };
});

/** Every query hook returns an empty, settled result; mutations resolve. */
function queryModule(overrides: Record<string, unknown>) {
  const settled = (data: unknown) => ({
    data,
    isLoading: false,
    isPending: false,
    isSuccess: true,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
    dataUpdatedAt: 0,
  });
  return new Proxy(overrides, {
    get(target, key: string) {
      if (key in target) return target[key];
      if (key.endsWith('Mutation')) return () => ({ mutateAsync: vi.fn(), isPending: false });
      if (key.startsWith('use')) return () => settled(undefined);
      return undefined;
    },
    has: () => true,
  });
}

vi.mock('@/lib/owner-queries', () =>
  queryModule({
    useOwnerVenuesQuery: () => ({
      data: [fixtures.venue],
      isPending: false,
      isSuccess: true,
      error: null,
    }),
    useOwnerVenuePitchesQuery: () => ({ data: [fixtures.pitch], isLoading: false, error: null }),
    useOwnerVenueReservationsQuery: () => ({
      data: [fixtures.reservation],
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    }),
    useOwnerCancelReservationMutation: () => ({ mutateAsync: cancelSpy, isPending: false }),
  }),
);
vi.mock('@/lib/player-queries', () => queryModule({}));
vi.mock('@/lib/notifications', async (importActual) => ({
  ...(await importActual<object>()),
  ...queryModule({}),
}));

import OwnerPage from './page';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('/owner upcoming days', () => {
  it('announces a cancel there and moves focus to its heading', async () => {
    window.history.replaceState(null, '', '/owner?view=bookings');
    Object.assign(HTMLDialogElement.prototype, {
      showModal(this: HTMLDialogElement) {
        this.open = true;
      },
      close(this: HTMLDialogElement) {
        this.open = false;
      },
    });
    render(<OwnerPage />);

    const upcoming = screen.getByRole('region', { name: 'Próximos días' });
    await userEvent.click(within(upcoming).getByText('Acciones'));
    await userEvent.click(within(upcoming).getByRole('button', { name: 'Cancelar reserva' }));
    await userEvent.click(screen.getByRole('radio', { name: /El complejo/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cancelar reserva' }));

    expect(cancelSpy).toHaveBeenCalled();
    expect(await within(upcoming).findByText('Cancelaste la reserva de Ana.')).toBeTruthy();
    expect(document.activeElement?.id).toBe('proximos-title');
  });
});
