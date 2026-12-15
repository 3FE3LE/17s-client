// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const createOne = vi.hoisted(() => vi.fn());
const createSeries = vi.hoisted(() => vi.fn());
vi.mock('@/lib/owner-queries', () => ({
  useCreateOwnerReservationMutation: () => ({ mutateAsync: createOne, isPending: false }),
  useCreateRecurringReservationMutation: () => ({ mutateAsync: createSeries, isPending: false }),
  useRecordReservationPaymentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
const FREE_SLOT = {
  startAt: '2026-10-10T01:00:00.000Z',
  endAt: '2026-10-10T02:00:00.000Z',
  status: 'AVAILABLE',
  priceMinor: 5_000_000,
};
const PAST_SLOT = {
  startAt: '2026-10-09T23:00:00.000Z',
  endAt: '2026-10-10T00:00:00.000Z',
  status: 'PAST',
  priceMinor: 5_000_000,
};
const availability = vi.hoisted(() => ({ slots: [] as unknown[] }));
vi.mock('@/lib/player-queries', () => ({
  usePitchAvailabilityQuery: () => ({
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    data: { currency: 'COP', slots: availability.slots },
  }),
}));

import { OwnerReservationSection } from './owner-reservation-form';
import type { OwnerVenue, PitchWithPricing } from '@/lib/owner-queries';

const venue = { id: 'v1', currency: 'COP', countryCode: 'CO' } as unknown as OwnerVenue;
const pitch = { id: 'p1', name: 'Cancha 1', sportType: 'football' } as unknown as PitchWithPricing;

function renderForm(props: Partial<ComponentProps<typeof OwnerReservationSection>> = {}) {
  render(
    <OwnerReservationSection
      venue={venue}
      pitches={[pitch]}
      timeZone="America/Bogota"
      todayKey="2026-10-05"
      {...props}
    />,
  );
}

async function fillBase() {
  await userEvent.click(screen.getByRole('radio', { name: /^8:00/ }));
  await userEvent.type(screen.getByLabelText('Nombre del cliente'), 'Los Pibes');
}

beforeEach(() => {
  availability.slots = [FREE_SLOT];
  createOne.mockReset();
  createSeries.mockReset();
});

describe('OwnerReservationSection weekly repeat', () => {
  it('creates a series and lists the skipped weeks', async () => {
    createSeries.mockResolvedValue({
      seriesId: 's1',
      created: [{ id: 'r1' }, { id: 'r3' }],
      skipped: [
        {
          startAt: '2026-10-17T01:00:00.000Z',
          reason: 'BLOCKED',
        },
      ],
    });
    renderForm();
    await fillBase();
    await userEvent.click(screen.getByRole('checkbox', { name: /repetir cada semana/i }));
    await userEvent.clear(screen.getByLabelText(/semanas/i));
    await userEvent.type(screen.getByLabelText(/semanas/i), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Crear reserva' }));

    expect(createSeries).toHaveBeenCalledWith({
      pitchId: 'p1',
      startAt: '2026-10-10T01:00:00.000Z',
      occurrences: 3,
      customerName: 'Los Pibes',
    });
    expect(createOne).not.toHaveBeenCalled();
    expect(await screen.findByText(/2 de 3 semanas reservadas/)).toBeTruthy();
    expect(screen.getByText(/cancha bloqueada/)).toBeTruthy();
  });

  it('rejects out-of-range weeks inline without calling the server', async () => {
    renderForm();
    await fillBase();
    await userEvent.click(screen.getByRole('checkbox', { name: /repetir cada semana/i }));
    await userEvent.clear(screen.getByLabelText(/semanas/i));
    await userEvent.type(screen.getByLabelText(/semanas/i), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Crear reserva' }));

    expect(await screen.findByText('Usa entre 2 y 52 semanas.')).toBeTruthy();
    expect(screen.queryByText(/semanas reservadas/)).toBeNull();
    expect(createSeries).not.toHaveBeenCalled();
  });

  it('keeps single bookings on the normal endpoint', async () => {
    createOne.mockResolvedValue({
      id: 'r1',
      startAt: '2026-10-10T01:00:00.000Z',
      endAt: '2026-10-10T02:00:00.000Z',
    });
    renderForm();
    await fillBase();
    await userEvent.click(screen.getByRole('button', { name: 'Crear reserva' }));

    expect(createOne).toHaveBeenCalledTimes(1);
    expect(createSeries).not.toHaveBeenCalled();
  });

  it('blocks a deposit above the slot price inline', async () => {
    renderForm();
    await fillBase();
    await userEvent.type(screen.getByLabelText(/Anticipo/), '60.000');
    await userEvent.click(screen.getByRole('button', { name: 'Crear reserva' }));

    expect(await screen.findByText('El anticipo supera el precio del turno.')).toBeTruthy();
    expect(createOne).not.toHaveBeenCalled();
  });

  it('asks for a slot and a valid phone before calling the server', async () => {
    renderForm();
    await userEvent.type(screen.getByLabelText('Nombre del cliente'), 'Los Pibes');
    await userEvent.type(screen.getByLabelText(/Teléfono/), '123');
    await userEvent.click(screen.getByRole('button', { name: 'Crear reserva' }));

    expect(await screen.findByText('Elige un horario disponible.')).toBeTruthy();
    expect(screen.getByText(/debe incluir el código de país/)).toBeTruthy();
    expect(createOne).not.toHaveBeenCalled();
  });
});

describe('OwnerReservationSection prefill', () => {
  it('preselects the slot that starts at the prefilled minute', async () => {
    createOne.mockResolvedValue({
      id: 'r1',
      startAt: '2026-10-10T01:00:00.000Z',
      endAt: '2026-10-10T02:00:00.000Z',
    });
    const onCreated = vi.fn();
    renderForm({ prefill: { pitchId: 'p1', date: '2026-10-09', minute: 20 * 60 }, onCreated });

    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^8:00/ }).checked).toBe(true);
    await userEvent.type(screen.getByLabelText('Nombre del cliente'), 'Los Pibes');
    await userEvent.click(screen.getByRole('button', { name: 'Crear reserva' }));

    expect(createOne).toHaveBeenCalledWith({
      pitchId: 'p1',
      startAt: '2026-10-10T01:00:00.000Z',
      customerName: 'Los Pibes',
    });
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it('selects nothing when no available slot starts at the prefilled minute', () => {
    renderForm({ prefill: { minute: 9 * 60 } });

    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^8:00/ }).checked).toBe(false);
  });

  describe('OwnerReservationSection past turns', () => {
    it('hides turns that already started', () => {
      availability.slots = [PAST_SLOT, FREE_SLOT];
      renderForm();
      expect(screen.queryByRole('radio', { name: /^6:00/ })).toBeNull();
      expect(screen.getByRole('radio', { name: /^8:00/ })).toBeTruthy();
    });

    it('says no times are left when every turn of the day already started', () => {
      availability.slots = [PAST_SLOT];
      renderForm();
      expect(screen.getByText('Ya no quedan horarios en Cancha 1 ese día.')).toBeTruthy();
    });
  });
});
