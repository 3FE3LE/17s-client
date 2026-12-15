// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const update = vi.hoisted(() => vi.fn());
vi.mock('@/lib/owner-queries', () => ({
  useUpdateVenueSettingsMutation: () => ({ mutateAsync: update, isPending: false }),
}));

import { VenueSettingsForm } from './venue-settings-form';
import type { OwnerVenue } from '@/lib/owner-queries';

const venue = {
  id: 'v1',
  name: 'Complejo',
  countryCode: 'CO',
  contactPhone: '+573001234567',
  paymentInstructions: '',
  depositPercent: 30,
  depositFromMinutes: 0,
  holdMinutes: 60,
  checkInGraceMinutes: 10,
  cancellationWindowHours: 24,
  lateCancelDeposit: 'retain',
  noShowDeposit: 'retain',
  conditionsText: '',
  bookingHorizonDays: 30,
  maxActiveReservationsPerPhone: 3,
  trustLevel: 'verified',
} as unknown as OwnerVenue;

async function replace(label: string, value: string) {
  const input = screen.getByLabelText(label);
  await userEvent.clear(input);
  if (value) await userEvent.type(input, value);
}

beforeEach(() => {
  update.mockReset();
  update.mockResolvedValue({ reservationsKeepingPolicy: 0 });
});

describe('VenueSettingsForm', () => {
  it('locks the deposit of a new venue and never sends it', async () => {
    render(<VenueSettingsForm venue={{ ...venue, trustLevel: 'new' }} />);
    const deposit = screen.getByLabelText<HTMLInputElement>('Anticipo (% del precio)');
    expect(deposit.disabled).toBe(true);
    expect(screen.getByText(/Tu complejo es nuevo en 7RC/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' }));
    expect(await screen.findByText(/Guardaste los ajustes/)).toBeTruthy();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0]?.[0]).not.toHaveProperty('depositPercent');
  });

  it('saves numeric fields as numbers', async () => {
    render(<VenueSettingsForm venue={venue} />);
    await replace('Anticipo (% del precio)', '50');
    await replace('Depósito desde (minutos reservados)', '90');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' }));

    expect(await screen.findByText(/Guardaste los ajustes/)).toBeTruthy();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        depositPercent: 50,
        depositFromMinutes: 90,
        holdMinutes: 60,
        checkInGraceMinutes: 10,
        bookingHorizonDays: 30,
        maxActiveReservationsPerPhone: 3,
      }),
    );
  });

  it('flags out-of-range values inline and does not call the server', async () => {
    render(<VenueSettingsForm venue={venue} />);
    await replace('Anticipo (% del precio)', '150');
    await replace('Reservas con anticipación (días)', '0');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' }));

    expect(await screen.findByText('Usa un número entero entre 0 y 100.')).toBeTruthy();
    expect(screen.getByText('Usa entre 1 y 180 días.')).toBeTruthy();
    expect(screen.getByText('Revisa los campos marcados.')).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses to clear a phone that was already set', async () => {
    render(<VenueSettingsForm venue={venue} />);
    await replace('Teléfono o WhatsApp de contacto', '');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' }));

    expect(await screen.findByText(/Deja un teléfono/)).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses an account in the free-text instructions and says where it goes', async () => {
    render(<VenueSettingsForm venue={venue} />);
    await replace('Instrucciones de pago', 'Nequi 300 123 4567');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' }));

    expect(await screen.findByText(/No pongas números, llaves ni correos aquí/)).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
  });
});
