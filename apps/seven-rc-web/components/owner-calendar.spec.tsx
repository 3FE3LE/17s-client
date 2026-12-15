// @vitest-environment jsdom
import { buildCalendarEvents } from '@17suit/module-seven-reservations-club/client';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { OwnerCalendar, type CalendarColumn } from './owner-calendar';

const TZ = 'America/Bogota'; // UTC-5, no DST
const at = (local: string) => new Date(`${local}:00-05:00`).toISOString();

const events = buildCalendarEvents(
  [
    {
      id: 'r1',
      pitchId: 'p1',
      status: 'confirmed',
      startAt: at('2026-10-09T20:00'),
      endAt: at('2026-10-09T21:00'),
      customerName: 'Ana',
    },
    {
      id: 'r2',
      pitchId: 'p1',
      status: 'pending_confirmation',
      startAt: at('2026-10-09T18:00'),
      endAt: at('2026-10-09T19:00'),
      customerName: 'Luis',
    },
    {
      id: 'other',
      pitchId: 'p2',
      status: 'confirmed',
      startAt: at('2026-10-09T20:00'),
      endAt: at('2026-10-09T21:00'),
      customerName: 'Otra cancha',
    },
  ],
  [
    {
      id: 'b1',
      pitchId: 'p1',
      startAt: at('2026-10-09T10:00'),
      endAt: at('2026-10-09T11:00'),
      reason: 'Mantenimiento',
    },
  ],
);

const columns: CalendarColumn[] = [
  { key: 'p1', dateKey: '2026-10-09', pitchId: 'p1', heading: 'Cancha 1' },
];

function renderCalendar(onSelectEvent = vi.fn(), selectedEventId: string | null = null) {
  render(
    <OwnerCalendar
      columns={columns}
      events={events}
      openingHours={[{ dayOfWeek: 5, openTime: '08:00', closeTime: '23:00' }]}
      timeZone={TZ}
      label="Calendario de prueba"
      selectedEventId={selectedEventId}
      onSelectEvent={onSelectEvent}
    />,
  );
  return onSelectEvent;
}

describe('OwnerCalendar', () => {
  it('exposes the grid as a labelled region with the column heading', () => {
    renderCalendar();
    expect(screen.getByRole('region', { name: 'Calendario de prueba' })).toBeTruthy();
    expect(screen.getByText('Cancha 1')).toBeTruthy();
  });

  it('renders an accessible button per event of the column and skips other pitches', () => {
    renderCalendar();
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /Ana, Confirmada/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Luis, Pendiente/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Bloqueada: Mantenimiento/ })).toBeTruthy();
    expect(screen.queryByText('Otra cancha')).toBeNull();
  });

  it('reports the selected event and marks the pressed one', async () => {
    const onSelect = renderCalendar();
    await userEvent.click(screen.getByRole('button', { name: /Ana, Confirmada/ }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }));
  });

  it('flags the selected event with aria-pressed', () => {
    renderCalendar(vi.fn(), 'r1');
    expect(
      screen.getByRole('button', { name: /Ana, Confirmada/ }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      screen.getByRole('button', { name: /Luis, Pendiente/ }).getAttribute('aria-pressed'),
    ).toBe('false');
  });

  describe('empty gaps', () => {
    const hours = [{ dayOfWeek: 5, openTime: '08:00', closeTime: '23:00' }];

    function renderPickable(onSelectEmptySlot = vi.fn()) {
      render(
        <OwnerCalendar
          columns={columns}
          events={[]}
          openingHours={hours}
          timeZone={TZ}
          label="Calendario de prueba"
          selectedEventId={null}
          onSelectEvent={vi.fn()}
          onSelectEmptySlot={onSelectEmptySlot}
        />,
      );
      const column = screen.getByTestId('calendar-column-p1');
      // jsdom has no layout: the column starts at y=0 and the window opens at 08:00.
      column.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
      return { column, onSelectEmptySlot };
    }

    it('reports the pitch, date and step-snapped minute of the clicked gap', async () => {
      const { column, onSelectEmptySlot } = renderPickable();
      // 08:00 window start + 100 minutes of offset = 09:40, snapped down to 09:30.
      await userEvent.pointer({
        keys: '[MouseLeft]',
        target: column,
        coords: { clientY: 100 * 0.9 },
      });
      expect(onSelectEmptySlot).toHaveBeenCalledWith({
        pitchId: 'p1',
        dateKey: '2026-10-09',
        minute: 9 * 60 + 30,
      });
    });

    it('ignores clicks on a day without opening hours', async () => {
      const onSelectEmptySlot = vi.fn();
      render(
        <OwnerCalendar
          columns={columns}
          events={[]}
          openingHours={[{ dayOfWeek: 1, openTime: '08:00', closeTime: '23:00' }]}
          timeZone={TZ}
          label="Calendario de prueba"
          selectedEventId={null}
          onSelectEvent={vi.fn()}
          onSelectEmptySlot={onSelectEmptySlot}
        />,
      );
      const column = screen.getByTestId('calendar-column-p1');
      column.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
      await userEvent.pointer({ keys: '[MouseLeft]', target: column, coords: { clientY: 90 } });
      expect(onSelectEmptySlot).not.toHaveBeenCalled();
    });

    it('does not treat a click on an event as an empty gap', async () => {
      const onSelectEmptySlot = vi.fn();
      render(
        <OwnerCalendar
          columns={columns}
          events={events}
          openingHours={hours}
          timeZone={TZ}
          label="Calendario de prueba"
          selectedEventId={null}
          onSelectEvent={vi.fn()}
          onSelectEmptySlot={onSelectEmptySlot}
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: /Ana, Confirmada/ }));
      expect(onSelectEmptySlot).not.toHaveBeenCalled();
    });
  });
});
