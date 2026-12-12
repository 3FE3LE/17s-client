// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const schedule = vi.hoisted(() => vi.fn());
const cancel = vi.hoisted(() => vi.fn());
const payees = vi.hoisted(() => ({
  current: { active: null, pending: null },
}));
vi.mock('@/lib/owner-queries', () => ({
  useVenuePayeesQuery: () => ({ isPending: false, isError: false, data: payees.current }),
  useScheduleVenuePayeeMutation: () => ({ mutateAsync: schedule, isPending: false }),
  useCancelVenuePayeeChangeMutation: () => ({ mutateAsync: cancel, isPending: false }),
}));

import { VenuePayeeForm } from './venue-payee-form';

const VENUE = { id: 'v1', timezone: 'America/Bogota' };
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

describe('VenuePayeeForm', () => {
  beforeEach(() => {
    schedule.mockReset();
    cancel.mockReset();
    payees.current = { active: null, pending: null };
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
    payees.current = {
      active: { ...PENDING, id: 'p1', method: 'bre_b', key: '@cancha', status: 'active' },
      pending: PENDING,
    };
    cancel.mockResolvedValue({ active: payees.current.active, pending: null });
    render(<VenuePayeeForm venue={VENUE} />);

    expect(screen.getByText('@cancha')).toBeTruthy();
    expect(screen.getByText(/Cambio programado para el/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar este cambio' }));
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Cambio cancelado/)).toBeTruthy();
  });
});
