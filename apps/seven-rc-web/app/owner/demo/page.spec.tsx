// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const demoQuery = vi.hoisted((): { value: Record<string, unknown> } => ({ value: {} }));
vi.mock('@/lib/owner-queries', () => ({ useOwnerDemoQuery: () => demoQuery.value }));

import OwnerDemoPage from './page';

// 2026-12-17 19:00 and 20:00 Bogotá (UTC-5); the 18th at 19:00.
const DEMO = {
  venue: {
    name: 'Complejo Demo 17Suit',
    slug: 'demo-17suit',
    address: 'Medellín',
    timezone: 'America/Bogota',
    currency: 'COP',
  },
  today: '2026-12-17',
  pitches: [
    {
      id: 'p1',
      name: 'Fútbol 5 · Cancha 1',
      sportType: 'futbol-5',
      capacity: 10,
      slotDurationMinutes: 60,
      basePriceMinor: 9_000_000,
    },
    {
      id: 'p2',
      name: 'Pádel 1',
      sportType: 'padel',
      capacity: 4,
      slotDurationMinutes: 90,
      basePriceMinor: 8_000_000,
    },
  ],
  reservations: [
    {
      id: 'r1',
      pitchId: 'p1',
      startAt: '2026-12-18T00:00:00.000Z',
      endAt: '2026-12-18T01:00:00.000Z',
      status: 'confirmed',
      customerName: 'Los Tigres FC',
      priceMinor: 11_000_000,
    },
    {
      id: 'r2',
      pitchId: 'p1',
      startAt: '2026-12-18T01:00:00.000Z',
      endAt: '2026-12-18T02:00:00.000Z',
      status: 'confirmed',
      customerName: null,
      priceMinor: 11_000_000,
    },
    {
      id: 'r3',
      pitchId: 'p2',
      startAt: '2026-12-19T00:00:00.000Z',
      endAt: '2026-12-19T01:30:00.000Z',
      status: 'confirmed',
      customerName: 'Camila R.',
      priceMinor: 10_000_000,
    },
  ],
};

beforeEach(() => {
  demoQuery.value = { data: DEMO, isPending: false, isError: false, error: null };
});

describe('owner sample panel', () => {
  it('labels the data as a fictional sample and leads to creating a venue', () => {
    render(<OwnerDemoPage />);

    expect(screen.getByText('Ejemplo · datos ficticios')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Crear mi complejo' }).getAttribute('href')).toBe(
      '/start',
    );
    expect(
      screen.getByRole('link', { name: 'Ver la página de reservas' }).getAttribute('href'),
    ).toBe('/c/demo-17suit');
    // Read-only: no form, nothing to submit.
    expect(document.querySelector('form')).toBeNull();
  });

  it("shows today's bookings per court, a visitor without a name, and switches day", async () => {
    render(<OwnerDemoPage />);

    expect(screen.getByText('2 reservas · $ 220.000')).toBeTruthy();
    const futbol = screen.getByRole('heading', { name: 'Fútbol 5 · Cancha 1' }).closest('article')!;
    expect(within(futbol).getByText('Los Tigres FC')).toBeTruthy();
    expect(within(futbol).getByText('Reserva en línea')).toBeTruthy();
    const padel = screen.getByRole('heading', { name: 'Pádel 1' }).closest('article')!;
    expect(within(padel).getByText('Sin reservas este día.')).toBeTruthy();

    const days = within(screen.getByRole('group', { name: 'Día de la agenda' })).getAllByRole(
      'button',
    );
    expect(days).toHaveLength(7);
    expect(days[0]!.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(days[1]!);
    expect(screen.getByText('1 reserva · $ 100.000')).toBeTruthy();
    expect(screen.getByText('Camila R.')).toBeTruthy();
  });

  it('points an owner who already has courts to their own panel', () => {
    demoQuery.value = { data: null, isPending: false, isError: false, error: null };
    render(<OwnerDemoPage />);

    expect(screen.getByRole('link', { name: 'Ir a mi panel' }).getAttribute('href')).toBe('/owner');
    expect(screen.queryByText('Ejemplo · datos ficticios')).toBeNull();
  });
});
