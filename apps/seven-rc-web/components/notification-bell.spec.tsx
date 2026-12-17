// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as NotificationsLib from '@/lib/notifications';

const state = vi.hoisted(() => ({
  count: 0,
  items: [] as unknown[],
  markAll: vi.fn(),
  markRead: vi.fn(),
  listEnabled: [] as boolean[],
}));
vi.mock('@/lib/notifications', async (importOriginal) => {
  const actual = await importOriginal<typeof NotificationsLib>();
  return {
    ...actual,
    useUnreadNotificationsCount: () => ({ data: state.count }),
    useNotificationsList: (options?: { enabled?: boolean }) => {
      state.listEnabled.push(options?.enabled ?? true);
      return {
        data: { pages: [{ items: state.items, nextCursor: null }] },
        isPending: false,
        isError: false,
      };
    },
    useMarkAllRead: () => ({ mutate: state.markAll, isPending: false }),
    useMarkRead: () => ({ mutate: state.markRead }),
  };
});

import { NotificationBell } from './notification-bell';

const notice = (id: string, readAt: string | null) => ({
  id,
  type: 'booking.new',
  params: {
    venueName: 'Cancha La 70',
    pitchName: 'Cancha 1',
    startAt: '2026-12-10T23:00:00.000Z',
    timezone: 'America/Bogota',
  },
  entityType: 'reservation',
  entityId: 'r1',
  readAt,
  createdAt: '2026-12-09T10:00:00.000Z',
});

beforeEach(() => {
  state.count = 0;
  state.items = [];
  state.listEnabled = [];
  state.markAll.mockReset();
  state.markRead.mockReset();
});

describe('NotificationBell', () => {
  it('announces the unread count and loads the list only once opened', async () => {
    state.count = 2;
    state.items = [notice('n1', null), notice('n2', '2026-12-09T11:00:00.000Z')];
    render(<NotificationBell className="btn" />);

    const bell = screen.getByRole('button', { name: 'Avisos, 2 sin leer' });
    expect(bell.getAttribute('aria-expanded')).toBe('false');
    expect(state.listEnabled.every((enabled) => !enabled)).toBe(true);

    await userEvent.click(bell);
    expect(bell.getAttribute('aria-expanded')).toBe('true');
    expect(state.listEnabled.at(-1)).toBe(true);
    const links = screen.getAllByRole('link', { name: /Nueva reserva en Cancha La 70/ });
    expect(links).toHaveLength(2);
    const [first] = links;
    expect(first?.getAttribute('href')).toBe('/owner');
    expect(first?.textContent).toMatch(/^Sin leer:/);
  });

  it('marks one notice read when opened, and all with the button', async () => {
    state.count = 1;
    state.items = [notice('n1', null)];
    render(<NotificationBell className="btn" />);
    await userEvent.click(screen.getByRole('button', { name: 'Avisos, 1 sin leer' }));

    await userEvent.click(screen.getByRole('button', { name: 'Marcar todo como leído' }));
    expect(state.markAll).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('link', { name: /Nueva reserva/ }));
    expect(state.markRead).toHaveBeenCalledWith('n1');
  });

  it('shows the empty state and closes on Escape', async () => {
    render(<NotificationBell className="btn" />);
    const bell = screen.getByRole('button', { name: 'Avisos' });
    await userEvent.click(bell);
    expect(screen.getByText(/Aún no tienes avisos/)).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(bell.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(bell);
  });
});
