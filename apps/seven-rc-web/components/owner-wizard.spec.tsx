// @vitest-environment jsdom
import { OWNER_DRAFT_STORAGE_KEY } from '@17suit/module-seven-reservations-club';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => nav.params,
}));

import { OwnerWizard, sampleSlots } from './owner-wizard';

const COMPLETE = {
  version: 1,
  venue: { name: 'Canchas El Golazo', city: 'Medellín' },
  pitch: {
    name: 'Cancha 1',
    sportType: 'futbol-5',
    slotDurationMinutes: 60,
    basePriceMinor: 12000000,
  },
  hours: { days: [1, 2, 3, 4, 5], openTime: '08:00', closeTime: '22:00' },
};

function storedDraft() {
  const raw = window.localStorage.getItem(OWNER_DRAFT_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
}

beforeEach(() => {
  window.localStorage.clear();
  nav.push.mockReset();
  nav.params = new URLSearchParams();
});

describe('OwnerWizard', () => {
  it('starts with the venue step and asks for no account', () => {
    render(<OwnerWizard />);
    expect(screen.getByRole('heading', { level: 1, name: 'Tu complejo' })).toBeTruthy();
    expect(screen.getByText('Paso 1 de 4')).toBeTruthy();
    expect(screen.getByText('No necesitas cuenta hasta publicar.')).toBeTruthy();
  });

  it('validates the venue inline and saves nothing', async () => {
    render(<OwnerWizard />);
    await userEvent.type(screen.getByLabelText(/Nombre del complejo/), 'ab');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(
      await screen.findByText('El nombre del complejo debe tener entre 3 y 120 caracteres.'),
    ).toBeTruthy();
    expect(screen.getByText('Cuéntanos la ciudad o el barrio.')).toBeTruthy();
    expect(storedDraft()).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('keeps the venue on the device and moves to the court step', async () => {
    render(<OwnerWizard />);
    await userEvent.type(screen.getByLabelText(/Nombre del complejo/), 'Canchas El Golazo');
    await userEvent.type(screen.getByLabelText(/Ciudad o barrio/), 'Medellín');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(storedDraft()).toEqual({
      version: 1,
      venue: { name: 'Canchas El Golazo', city: 'Medellín' },
    });
    expect(nav.push).toHaveBeenCalledWith('/empezar?paso=2');
  });

  it('never lets the URL skip a step that is still missing', () => {
    nav.params = new URLSearchParams('paso=4');
    render(<OwnerWizard />);
    expect(screen.getByRole('heading', { level: 1, name: 'Tu complejo' })).toBeTruthy();
  });

  it('requires a price above zero on the court step', async () => {
    window.localStorage.setItem(
      OWNER_DRAFT_STORAGE_KEY,
      JSON.stringify({ version: 1, venue: COMPLETE.venue }),
    );
    nav.params = new URLSearchParams('paso=2');
    render(<OwnerWizard />);
    await userEvent.type(screen.getByLabelText(/Precio por turno/), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByText('Escribe el precio, ej. 120.000.')).toBeTruthy();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('previews the venue and sends sign-up back to publish it', () => {
    window.localStorage.setItem(OWNER_DRAFT_STORAGE_KEY, JSON.stringify(COMPLETE));
    nav.params = new URLSearchParams('paso=4');
    render(<OwnerWizard />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Así lo verán los jugadores' }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Canchas El Golazo' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Crear cuenta y publicar' }).getAttribute('href')).toBe(
      '/sign-up?redirect_url=%2Fempezar%2Fpublicar',
    );
    expect(screen.getByRole('link', { name: 'Ya tengo cuenta' }).getAttribute('href')).toBe(
      '/sign-in?redirect_url=%2Fempezar%2Fpublicar',
    );
  });
});

describe('sampleSlots', () => {
  it('lists the first slots that fit before closing, midnight included', () => {
    expect(sampleSlots({ days: [1], openTime: '08:00', closeTime: '10:30' }, 60)).toEqual([
      '08:00',
      '09:00',
    ]);
    expect(sampleSlots({ days: [1], openTime: '22:00', closeTime: '00:00' }, 60)).toEqual([
      '22:00',
      '23:00',
    ]);
  });
});
