// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const update = vi.hoisted(() => vi.fn());
const PREFERENCES = [
  { type: 'booking.new', channel: 'push', enabled: true },
  { type: 'booking.confirmed', channel: 'push', enabled: false },
];
vi.mock('@/lib/notifications', () => ({
  usePreferences: () => ({ data: PREFERENCES, isPending: false, isError: false }),
  useUpdatePreferences: () => ({ mutateAsync: update, isPending: false }),
}));

import { NotificationPreferencesForm } from './notification-preferences-form';

beforeEach(() => {
  update.mockReset();
  update.mockResolvedValue(PREFERENCES);
});

describe('NotificationPreferencesForm', () => {
  it('saves the switches and confirms only after the request resolves', async () => {
    render(<NotificationPreferencesForm />);
    const newBookings = screen.getByRole('checkbox', { name: /Reservas nuevas en mis complejos/ });
    const confirmed = screen.getByRole('checkbox', { name: /Mi reserva fue confirmada/ });
    expect((newBookings as HTMLInputElement).checked).toBe(true);
    expect((confirmed as HTMLInputElement).checked).toBe(false);

    await userEvent.click(newBookings);
    await userEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));

    expect(update).toHaveBeenCalledWith([
      { type: 'booking.new', channel: 'push', enabled: false },
      { type: 'booking.confirmed', channel: 'push', enabled: false },
    ]);
    expect(await screen.findByText('Preferencias guardadas.')).toBeTruthy();
  });

  it('shows the failure inline', async () => {
    update.mockRejectedValue(new Error('boom'));
    render(<NotificationPreferencesForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Preferencias guardadas.')).toBeNull();
  });
});
