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
interface Catalog {
  venues: unknown[];
  pitches: unknown[];
  availability: unknown;
}
const catalog = vi.hoisted((): Catalog => ({ venues: [], pitches: [], availability: undefined }));
const query = (data: unknown) => ({
  data,
  isLoading: false,
  error: null,
  refetch: vi.fn(),
});
vi.mock('@/lib/player-queries', () => ({
  usePlayerVenuesQuery: (term?: string) => {
    venuesQuery(term);
    return query(catalog.venues);
  },
  usePlayerVenuePitchesQuery: () => query(catalog.pitches),
  usePitchAvailabilityQuery: () => query(catalog.availability),
  useMyReservationsQuery: () => query(myReservations()),
  useCreateReservationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCancelReservationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import PlayPage from './page';

beforeEach(() => {
  catalog.venues = [];
  catalog.pitches = [];
  catalog.availability = undefined;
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

  it('tells an unpaid request inside the window that it frees up by itself', () => {
    const startAt = new Date(Date.now() + 5 * 3_600_000);
    myReservations.mockReturnValue([
      {
        id: 'r2',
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
        payee: null,
      },
    ]);
    render(<PlayPage />);

    expect(screen.getByText(/no pagues el anticipo: el turno se libera solo/)).toBeTruthy();
    expect(screen.queryByText(/Ya no se puede cancelar en línea/)).toBeNull();
  });

  describe('booking summary terms', () => {
    function offer(startInHours: number) {
      const start = new Date(Date.now() + startInHours * 3_600_000);
      start.setUTCMinutes(0, 0, 0);
      catalog.venues = [
        {
          id: 'v1',
          name: 'Canchas UX',
          address: 'Laureles',
          timezone: 'America/Bogota',
          bookingHorizonDays: 30,
          currency: 'COP',
        },
      ];
      catalog.pitches = [
        {
          id: 'p1',
          name: 'Cancha 1',
          sportType: 'FUTBOL_5',
          slotDurationMinutes: 60,
          depositPercent: 30,
          holdMinutes: 30,
          cancellationWindowHours: 24,
          lateCancelDeposit: 'retain',
          noShowDeposit: 'retain',
          conditionsText: null,
        },
      ];
      catalog.availability = {
        currency: 'COP',
        slots: [
          {
            startAt: start.toISOString(),
            endAt: new Date(start.getTime() + 3_600_000).toISOString(),
            status: 'AVAILABLE',
            priceMinor: 12_000_000,
          },
        ],
      };
    }

    async function pickTheSlot() {
      render(<PlayPage />);
      const slot = screen
        .getAllByRole('radio')
        .find((radio) => radio.getAttribute('name') === 'horario');
      if (!slot) throw new Error('no free slot rendered');
      await userEvent.click(slot);
    }

    it('shows the deposit, hold and cancellation terms before booking', async () => {
      offer(72);
      await pickTheSlot();
      expect(screen.getByText(/\$\s?36\.000 \(30 %\)/)).toBeTruthy();
      expect(screen.getByText(/Apartamos el turno 30 min/)).toBeTruthy();
      expect(
        screen.getByText(/Puedes cancelar en línea hasta 24 horas antes del turno/),
      ).toBeTruthy();
    });

    it('hides turns that already started and says what hours each part of the day covers', () => {
      offer(72);
      const free = (catalog.availability as { slots: Array<Record<string, unknown>> }).slots[0];
      const past = {
        ...free,
        startAt: '2020-01-01T13:00:00.000Z',
        endAt: '2020-01-01T14:00:00.000Z',
        status: 'PAST',
      };
      catalog.availability = { currency: 'COP', slots: [past, free] };
      render(<PlayPage />);
      expect(
        screen.getAllByRole('radio').filter((radio) => radio.getAttribute('name') === 'horario'),
      ).toHaveLength(1);
      expect(screen.queryByText('ya pasó')).toBeNull();
      // The free turn's part depends on the current hour; every part names its range.
      expect(
        screen.getByRole('heading', {
          name: /^(Mañana · antes de 12:00|Tarde · 12:00 .+ a 6:00|Noche · desde 6:00)/,
        }),
      ).toBeTruthy();
    });

    it('warns that online cancellation already closed inside the window', async () => {
      offer(5);
      await pickTheSlot();
      expect(screen.getByText(/ya pasó el plazo para cancelar en línea/)).toBeTruthy();
    });
  });
});
