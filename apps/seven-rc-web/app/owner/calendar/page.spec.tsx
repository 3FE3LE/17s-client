// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock('@17suit/module-seven-reservations-club/client', async (importActual) => ({
  ...(await importActual<object>()),
}));

const reservationsQuery = vi.hoisted(() => vi.fn());
const blocksQuery = vi.hoisted(() => vi.fn());
const reservationsData = vi.hoisted(() => ({ current: [] as unknown[] }));
const cancelSpy = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const noopMutation = vi.hoisted(() => () => ({
  mutateAsync: () => Promise.resolve(),
  isPending: false,
}));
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
    return { data: reservationsData.current, isLoading: false, error: null };
  },
  useOwnerVenueBlocksQuery: (...args: unknown[]) => {
    blocksQuery(...args);
    return { data: [], isLoading: false, error: null };
  },
  useConfirmVenueReservationMutation: noopMutation,
  useRejectVenueReservationMutation: noopMutation,
  useCheckInMutation: noopMutation,
  useCompleteReservationMutation: noopMutation,
  useMarkNoShowMutation: noopMutation,
  useOwnerCancelReservationMutation: () => ({ mutateAsync: cancelSpy, isPending: false }),
  useCancelReservationSeriesMutation: noopMutation,
  useRecordReservationPaymentMutation: noopMutation,
  useCreateOwnerReservationMutation: noopMutation,
  useCreateRecurringReservationMutation: noopMutation,
}));
vi.mock('@/lib/player-queries', () => ({
  usePitchAvailabilityQuery: () => ({
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    data: { currency: 'COP', slots: [] },
  }),
}));
vi.mock('@/components/customer-history-note', () => ({ CustomerHistoryNote: () => null }));

import OwnerCalendarPage from './page';

beforeEach(() => {
  reservationsQuery.mockClear();
  blocksQuery.mockClear();
  reservationsData.current = [];
});

afterEach(() => vi.useRealTimers());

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

  it('opens the reservation form from New reservation', async () => {
    render(<OwnerCalendarPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Nueva reserva' }));
    expect(screen.getByRole('heading', { name: 'Nueva reserva' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar formulario' }));
    expect(screen.queryByRole('heading', { name: 'Nueva reserva' })).toBeNull();
  });

  it('offers the reservation actions in the detail panel', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-09T15:00:00-05:00'));
    reservationsData.current = [
      {
        id: 'r1',
        pitchId: 'p1',
        status: 'confirmed',
        startAt: '2026-10-09T20:00:00-05:00',
        endAt: '2026-10-09T21:00:00-05:00',
        customerName: 'Ana',
        paidMinor: 0,
        depositMinor: 0,
        checkedInAt: null,
        seriesId: null,
        pitch: { name: 'Cancha 1' },
      },
    ];
    render(<OwnerCalendarPage />);
    await userEvent.click(screen.getByRole('button', { name: /Ana, Confirmada/ }));
    await userEvent.click(screen.getByText('Acciones'));
    expect(screen.getByRole('button', { name: 'Cancelar reserva' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Registrar llegada' })).toBeTruthy();
  });

  it('asks who cancels and sends it, so a venue cancel never counts against the player', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-09T15:00:00-05:00'));
    // jsdom has no modal dialogs: open and close by the attribute.
    Object.assign(HTMLDialogElement.prototype, {
      showModal(this: HTMLDialogElement) {
        this.open = true;
      },
      close(this: HTMLDialogElement) {
        this.open = false;
      },
    });
    cancelSpy.mockClear();
    reservationsData.current = [
      {
        id: 'r1',
        pitchId: 'p1',
        status: 'confirmed',
        startAt: '2026-10-09T20:00:00-05:00',
        endAt: '2026-10-09T21:00:00-05:00',
        customerName: 'Ana',
        paidMinor: 0,
        depositMinor: 0,
        checkedInAt: null,
        seriesId: null,
        pitch: { name: 'Cancha 1' },
        policySnapshot: { cancellationWindowHours: 24, lateCancelDeposit: 'retain' },
      },
    ];
    render(<OwnerCalendarPage />);
    await userEvent.click(screen.getByRole('button', { name: /Ana, Confirmada/ }));
    await userEvent.click(screen.getByText('Acciones'));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));

    await userEvent.click(screen.getByRole('button', { name: 'Sí, cancelar reserva' }));
    expect(await screen.findByText('Indica quién cancela.')).toBeTruthy();
    expect(cancelSpy).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('radio', { name: /El complejo/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cancelar reserva' }));
    expect(cancelSpy).toHaveBeenCalledWith({
      reservationId: 'r1',
      input: { requestedBy: 'venue' },
    });
  });
});
