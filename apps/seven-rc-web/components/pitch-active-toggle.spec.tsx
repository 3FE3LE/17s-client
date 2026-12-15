// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const setActive = vi.hoisted(() => vi.fn());
vi.mock('@/lib/owner-queries', () => ({
  useSetPitchActiveMutation: () => ({ mutateAsync: setActive, isPending: false }),
}));

import { PitchActiveToggle } from './pitch-active-toggle';
import type { PitchWithPricing } from '@/lib/owner-queries';

const pitch = (isActive: boolean) =>
  ({ id: 'p1', name: 'Cancha 1', isActive }) as unknown as PitchWithPricing;

beforeEach(() => {
  setActive.mockReset();
  setActive.mockResolvedValue({});
});

describe('PitchActiveToggle', () => {
  it('deactivates an active pitch', async () => {
    render(<PitchActiveToggle venueId="v1" pitch={pitch(true)} />);
    await userEvent.click(screen.getByRole('button', { name: 'Desactivar cancha' }));
    expect(setActive).toHaveBeenCalledWith({ isActive: false });
  });

  it('reactivates an inactive pitch and says it is closed', async () => {
    render(<PitchActiveToggle venueId="v1" pitch={pitch(false)} />);
    expect(screen.getByText(/está inactiva/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Reactivar cancha' }));
    expect(setActive).toHaveBeenCalledWith({ isActive: true });
  });

  it('shows the failure inline', async () => {
    setActive.mockRejectedValue(new Error('boom'));
    render(<PitchActiveToggle venueId="v1" pitch={pitch(true)} />);
    await userEvent.click(screen.getByRole('button', { name: 'Desactivar cancha' }));
    expect(await screen.findByText(/No se pudo cambiar la disponibilidad/)).toBeTruthy();
  });
});
