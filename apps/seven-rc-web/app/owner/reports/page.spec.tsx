// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
const reportQuery = vi.hoisted(() => vi.fn());
const reportData = vi.hoisted((): { value: unknown } => ({ value: null }));
vi.mock('@/lib/owner-queries', () => ({
  useOwnerVenuesQuery: () => ({
    data: [{ id: 'v1', name: 'Complejo', slug: 'c', currency: 'COP', timezone: 'America/Bogota' }],
    error: null,
  }),
  useOwnerVenueReportQuery: (...args: unknown[]) => {
    reportQuery(...args);
    return { data: reportData.value, isLoading: false, error: null, refetch: vi.fn() };
  },
  useOwnerVenueReservationsQuery: () => ({ data: null, isLoading: false, error: null }),
}));

import OwnerReportsPage from './page';

beforeEach(() => {
  reportQuery.mockClear();
  reportData.value = null;
});

describe('reports period form', () => {
  it('rejects an end date before the start inline and keeps the applied period', async () => {
    render(<OwnerReportsPage />);
    const to = screen.getByLabelText('Hasta');
    await userEvent.clear(to);
    await userEvent.type(to, '2000-01-01');
    const calls = reportQuery.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: 'Ver reporte' }));

    expect(
      await screen.findByText('La fecha de fin no puede ser anterior a la de inicio.'),
    ).toBeTruthy();
    expect(reportQuery.mock.calls.slice(calls).every((c) => c[2] !== '2000-01-01')).toBe(true);
  });

  it('applies a preset period', async () => {
    render(<OwnerReportsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Últimos 7 días' }));
    const [, from = '', to = ''] = reportQuery.mock.calls.at(-1) as string[];
    expect(from < to).toBe(true);
  });
});

describe('reports summary', () => {
  it('says money counts by turn date and keeps the pitch table scrollable', () => {
    const pitch = {
      pitchId: 'p1',
      name: 'Cancha 1',
      collectedMinor: 0,
      pendingMinor: 0,
      occupancyRate: 0,
      bookedMinutes: 0,
      reservationsByStatus: {},
      peakHours: [],
    };
    reportData.value = {
      dateFrom: '2026-10-01',
      dateTo: '2026-10-31',
      currency: 'COP',
      pitches: [pitch],
      totals: { ...pitch },
    };
    render(<OwnerReportsPage />);

    expect(screen.getByText(/cuyo turno cae en el período/)).toBeTruthy();
    const region = screen.getByRole('region', {
      name: 'Detalle por cancha del período seleccionado',
    });
    expect(region.className).toContain('min-w-0');
    expect(region.className).toContain('overflow-x-auto');
    expect(region.getAttribute('tabindex')).toBe('0');
  });
});
