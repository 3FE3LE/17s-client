// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const schedule = vi.hoisted(() => vi.fn());
const cancel = vi.hoisted(() => vi.fn());
const payeesQuery = vi.hoisted(() => vi.fn());
vi.mock('@/lib/owner-queries', () => ({
  useVenuePayeesQuery: () => payeesQuery() as unknown,
  useScheduleVenuePayeeMutation: () => ({ mutateAsync: schedule, isPending: false }),
  useCancelVenuePayeeChangeMutation: () => ({ mutateAsync: cancel, isPending: false }),
}));

import { VenuePayeeForm } from './venue-payee-form';

const VENUE = { id: 'v1', timezone: 'America/Bogota', trustLevel: 'verified' as const };
const PENDING = {
  id: 'p2',
  method: 'nequi',
  key: '300 123 4567',
  holderName: 'Ana Gómez',
  status: 'pending',
  effectiveAt: '2026-12-13T15:00:00.000Z',
  createdAt: '2026-12-11T15:00:00.000Z',
  activatedAt: null,
};

function showPayees(data: { active: object | null; pending: object | null }) {
  payeesQuery.mockReturnValue({ isPending: false, isError: false, data });
}

describe('VenuePayeeForm', () => {
  beforeEach(() => {
    schedule.mockReset();
    cancel.mockReset();
    showPayees({ active: null, pending: null });
  });

  it('validates inline without calling the server', async () => {
    render(<VenuePayeeForm venue={VENUE} />);
    await userEvent.type(screen.getByLabelText('Llave o cuenta'), 'ab');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar datos de pago' }));

    expect(await screen.findAllByText('Escribe al menos 3 caracteres.')).toHaveLength(2);
    expect(schedule).not.toHaveBeenCalled();
  });

  it('schedules the change and says when players will see it', async () => {
    schedule.mockResolvedValue({ active: null, pending: PENDING });
    render(<VenuePayeeForm venue={VENUE} />);
    await userEvent.selectOptions(screen.getByLabelText('Medio'), 'nequi');
    await userEvent.type(screen.getByLabelText('Llave o cuenta'), '300 123 4567');
    await userEvent.type(screen.getByLabelText('Titular de la cuenta'), 'Ana Gómez');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar datos de pago' }));

    expect(schedule).toHaveBeenCalledWith({
      method: 'nequi',
      key: '300 123 4567',
      holderName: 'Ana Gómez',
    });
    expect(await screen.findByText(/Los jugadores los verán desde el/)).toBeTruthy();
  });

  it('shows the pending change next to the active details and lets the owner cancel it', async () => {
    const active = { ...PENDING, id: 'p1', method: 'bre_b', key: '@cancha', status: 'active' };
    showPayees({ active, pending: PENDING });
    cancel.mockResolvedValue({ active, pending: null });
    render(<VenuePayeeForm venue={VENUE} />);

    expect(screen.getByText('@cancha')).toBeTruthy();
    expect(screen.getByText(/Cambio programado para el/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar este cambio' }));
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Cambio cancelado/)).toBeTruthy();
  });

  it('tells a new venue its first payment details apply right away', () => {
    render(<VenuePayeeForm venue={{ ...VENUE, trustLevel: 'new' }} />);
    expect(screen.getByText(/Tus primeros datos de pago aplican al guardarlos/)).toBeTruthy();
  });

  it('keeps the 48 h notice for a verified venue', () => {
    render(<VenuePayeeForm venue={VENUE} />);
    expect(screen.getByText(/aplican 48 horas después de guardarlos/)).toBeTruthy();
  });
});
