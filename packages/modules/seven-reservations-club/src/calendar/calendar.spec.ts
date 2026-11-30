import { describe, expect, it } from 'vitest';

import { buildCalendarEvents } from './build-events';
import {
  assignLanes,
  computeDayWindow,
  DEFAULT_WINDOW,
  eventsForDay,
  hourTicks,
  minuteAtOffset,
  placeInWindow,
} from './layout';
import { addDaysToKey, startOfWeekKey, weekdayOfKey } from './time';

const TZ = 'America/Bogota'; // UTC-5, no DST
const at = (local: string) => new Date(`${local}:00-05:00`).toISOString();

const reservation = (
  id: string,
  status: string,
  start: string,
  end: string,
  extra: Record<string, unknown> = {},
) => ({
  id,
  pitchId: 'p1',
  status,
  startAt: at(start),
  endAt: at(end),
  customerName: `Cliente ${id}`,
  ...extra,
});

describe('buildCalendarEvents', () => {
  it('maps booked statuses, holds and active blocks; drops released slots', () => {
    const events = buildCalendarEvents(
      [
        reservation('a', 'confirmed', '2026-10-09T20:00', '2026-10-09T21:00'),
        reservation('b', 'pending_confirmation', '2026-10-09T18:00', '2026-10-09T19:00'),
        reservation('c', 'no_show', '2026-10-09T10:00', '2026-10-09T11:00'),
        reservation('d', 'cancelled', '2026-10-09T12:00', '2026-10-09T13:00'),
        reservation('e', 'rejected', '2026-10-09T14:00', '2026-10-09T15:00'),
        reservation('f', 'expired', '2026-10-09T16:00', '2026-10-09T17:00'),
      ],
      [
        {
          id: 'blk',
          pitchId: 'p1',
          startAt: at('2026-10-09T08:00'),
          endAt: at('2026-10-09T09:00'),
          reason: ' Mantenimiento ',
        },
        {
          id: 'off',
          pitchId: 'p1',
          startAt: at('2026-10-09T07:00'),
          endAt: at('2026-10-09T08:00'),
          isActive: false,
        },
      ],
    );

    expect(events.map((e) => [e.id, e.kind, e.tone])).toEqual([
      ['blk', 'block', 'neutral'],
      ['c', 'reservation', 'danger'],
      ['b', 'hold', 'warning'],
      ['a', 'reservation', 'success'],
    ]);
    expect(events[0]?.label).toBe('Mantenimiento');
  });

  it('falls back to the user name when the customer name is empty', () => {
    const [event] = buildCalendarEvents(
      [
        reservation('a', 'confirmed', '2026-10-09T20:00', '2026-10-09T21:00', {
          customerName: ' ',
          user: { displayName: 'Ana' },
        }),
      ],
      [],
    );
    expect(event?.label).toBe('Ana');
  });
});

describe('eventsForDay', () => {
  const events = buildCalendarEvents(
    [
      reservation('a', 'confirmed', '2026-10-09T20:00', '2026-10-09T21:30'),
      reservation('night', 'confirmed', '2026-10-09T23:00', '2026-10-10T01:00'),
      {
        ...reservation('other', 'confirmed', '2026-10-09T20:00', '2026-10-09T21:00'),
        pitchId: 'p2',
      },
    ],
    [],
  );

  it('positions an event in venue-local minutes and filters by pitch', () => {
    const day = eventsForDay(events, '2026-10-09', TZ, 'p1');
    const a = day.find((item) => item.event.id === 'a');
    expect(a).toMatchObject({ topMinutes: 20 * 60, heightMinutes: 90 });
    expect(day.some((item) => item.event.id === 'other')).toBe(false);
  });

  it('clips an event that crosses midnight to each day', () => {
    const first = eventsForDay(events, '2026-10-09', TZ, 'p1').find((i) => i.event.id === 'night');
    const second = eventsForDay(events, '2026-10-10', TZ, 'p1').find((i) => i.event.id === 'night');
    expect(first).toMatchObject({ topMinutes: 23 * 60, heightMinutes: 60 });
    expect(second).toMatchObject({ topMinutes: 0, heightMinutes: 60 });
    expect(eventsForDay(events, '2026-10-11', TZ, 'p1')).toEqual([]);
  });

  it('uses the venue zone, not the runtime zone, for the day', () => {
    // 2026-10-10T02:00Z is 21:00 on Oct 9 in Bogotá.
    const late = buildCalendarEvents(
      [
        {
          id: 'z',
          pitchId: 'p1',
          status: 'confirmed',
          startAt: '2026-10-10T02:00:00.000Z',
          endAt: '2026-10-10T03:00:00.000Z',
        },
      ],
      [],
    );
    expect(eventsForDay(late, '2026-10-09', TZ)).toHaveLength(1);
    expect(eventsForDay(late, '2026-10-10', TZ)).toHaveLength(0);
  });
});

describe('assignLanes', () => {
  const item = (id: string, top: number, height: number) => ({
    event: { id } as never,
    topMinutes: top,
    heightMinutes: height,
    lane: 0,
    laneCount: 1,
  });

  it('keeps separate events in one lane and splits overlapping ones', () => {
    const lanes = assignLanes([item('a', 0, 60), item('b', 60, 60), item('c', 30, 60)]);
    const byId = Object.fromEntries(lanes.map((l) => [(l.event as { id: string }).id, l]));
    expect(byId.a).toMatchObject({ lane: 0, laneCount: 2 });
    expect(byId.c).toMatchObject({ lane: 1, laneCount: 2 });
    expect(byId.b).toMatchObject({ lane: 0, laneCount: 2 });
  });

  it('does not widen unrelated clusters', () => {
    const lanes = assignLanes([item('a', 0, 60), item('b', 120, 60)]);
    expect(lanes.every((l) => l.laneCount === 1)).toBe(true);
  });
});

describe('window', () => {
  const hours = [
    { dayOfWeek: 5, openTime: '10:00', closeTime: '22:00' },
    { dayOfWeek: 5, openTime: '08:30', closeTime: '20:00' },
  ];

  it('unions opening hours of the weekday, widened to whole hours', () => {
    expect(computeDayWindow('2026-10-09', hours)).toEqual({ startMinute: 480, endMinute: 22 * 60 });
  });

  it('falls back to the default when no hours match the weekday', () => {
    expect(computeDayWindow('2026-10-10', hours)).toEqual(DEFAULT_WINDOW);
  });

  it('treats 00:00 closing as midnight', () => {
    expect(
      computeDayWindow('2026-10-09', [{ dayOfWeek: 5, openTime: '18:00', closeTime: '00:00' }]),
    ).toEqual({ startMinute: 18 * 60, endMinute: 24 * 60 });
  });

  it('stretches to events outside opening hours so nothing is clipped', () => {
    const [positioned] = eventsForDay(
      buildCalendarEvents(
        [reservation('x', 'confirmed', '2026-10-09T07:00', '2026-10-09T08:00')],
        [],
      ),
      '2026-10-09',
      TZ,
    );
    expect(computeDayWindow('2026-10-09', hours, positioned ? [positioned] : []).startMinute).toBe(
      7 * 60,
    );
  });

  it('rebases onto the window, clips and drops what is outside', () => {
    const window = { startMinute: 600, endMinute: 720 };
    const mk = (top: number, height: number) => ({
      event: {} as never,
      topMinutes: top,
      heightMinutes: height,
      lane: 0,
      laneCount: 1,
    });
    expect(placeInWindow([mk(570, 60), mk(700, 60), mk(0, 30), mk(900, 30)], window)).toEqual([
      expect.objectContaining({ topMinutes: 0, heightMinutes: 30 }),
      expect.objectContaining({ topMinutes: 100, heightMinutes: 20 }),
    ]);
  });

  it('lists hour ticks and snaps pointer offsets to the pitch step', () => {
    const window = { startMinute: 600, endMinute: 780 };
    expect(hourTicks(window)).toEqual([
      { hour: 10, offsetMinutes: 0 },
      { hour: 11, offsetMinutes: 60 },
      { hour: 12, offsetMinutes: 120 },
    ]);
    expect(minuteAtOffset(window, 47, 30)).toBe(630);
    expect(minuteAtOffset(window, 180, 30)).toBeNull();
    expect(minuteAtOffset(window, -1, 30)).toBeNull();
  });
});

describe('date keys', () => {
  it('computes weekday and Monday-based weeks', () => {
    expect(weekdayOfKey('2026-10-09')).toBe(5);
    expect(startOfWeekKey('2026-10-09')).toBe('2026-10-05');
    expect(startOfWeekKey('2026-10-11')).toBe('2026-10-05'); // Sunday belongs to the week before
    expect(startOfWeekKey('2026-10-05')).toBe('2026-10-05');
    expect(addDaysToKey('2026-10-31', 1)).toBe('2026-11-01');
  });
});
