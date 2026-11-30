import { dateKeyInZone, minuteOfDayInZone, parseTimeToMinutes, weekdayOfKey } from './time';
import type { CalendarEvent, CalendarWindow, PositionedEvent } from './types';

export const DEFAULT_WINDOW: CalendarWindow = { startMinute: 6 * 60, endMinute: 24 * 60 };

export interface CalendarOpeningHours {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
}

const HOUR = 60;

/**
 * Visible range for a day: the union of the pitches' opening hours that day, widened to
 * whole hours and stretched to include any event outside them (a block or a booking made
 * before the hours changed must never be clipped). Falls back to `DEFAULT_WINDOW`.
 */
export function computeDayWindow(
  dateKey: string,
  openingHours: readonly CalendarOpeningHours[],
  positioned: readonly PositionedEvent[] = [],
): CalendarWindow {
  const weekday = weekdayOfKey(dateKey);
  let start = Infinity;
  let end = -Infinity;
  for (const hours of openingHours) {
    if (hours.dayOfWeek !== weekday) continue;
    const open = parseTimeToMinutes(hours.openTime);
    let close = parseTimeToMinutes(hours.closeTime);
    if (close <= open) close = 24 * HOUR; // 00:00 = midnight (and overnight closes clip to the day)
    start = Math.min(start, open);
    end = Math.max(end, close);
  }
  if (!Number.isFinite(start)) return DEFAULT_WINDOW;
  for (const item of positioned) {
    start = Math.min(start, item.topMinutes);
    end = Math.max(end, item.topMinutes + item.heightMinutes);
  }
  return {
    startMinute: Math.max(0, Math.floor(start / HOUR) * HOUR),
    endMinute: Math.min(24 * HOUR, Math.ceil(end / HOUR) * HOUR),
  };
}

/**
 * Events of one pitch that touch `dateKey`, as minutes inside that local day
 * (an event that crosses midnight is clipped to the day). `topMinutes` is measured from
 * local midnight here; `placeInWindow` rebases it onto a window.
 */
export function eventsForDay(
  events: readonly CalendarEvent[],
  dateKey: string,
  timeZone: string,
  pitchId?: string,
): PositionedEvent[] {
  const result: PositionedEvent[] = [];
  for (const event of events) {
    if (pitchId && event.pitchId !== pitchId) continue;
    const startKey = dateKeyInZone(event.startAt, timeZone);
    const endInstant = new Date(new Date(event.endAt).getTime() - 1);
    const endKey = dateKeyInZone(endInstant, timeZone);
    if (startKey > dateKey || endKey < dateKey) continue;
    const top = startKey < dateKey ? 0 : minuteOfDayInZone(event.startAt, timeZone);
    const bottom = endKey > dateKey ? 24 * HOUR : minuteOfDayInZone(endInstant, timeZone) + 1;
    if (bottom <= top) continue;
    result.push({ event, topMinutes: top, heightMinutes: bottom - top, lane: 0, laneCount: 1 });
  }
  return assignLanes(result);
}

/** Overlapping events share the column side by side (a hold over a block, for example). */
export function assignLanes(items: readonly PositionedEvent[]): PositionedEvent[] {
  const sorted = [...items].sort(
    (a, b) => a.topMinutes - b.topMinutes || b.heightMinutes - a.heightMinutes,
  );
  const placed: PositionedEvent[] = [];
  let cluster: PositionedEvent[] = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];

  const flush = () => {
    for (const item of cluster) item.laneCount = laneEnds.length;
    placed.push(...cluster);
    cluster = [];
    laneEnds = [];
    clusterEnd = -1;
  };

  for (const item of sorted) {
    if (cluster.length > 0 && item.topMinutes >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= item.topMinutes);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(0);
    }
    const bottom = item.topMinutes + item.heightMinutes;
    laneEnds[lane] = bottom;
    clusterEnd = Math.max(clusterEnd, bottom);
    cluster.push({ ...item, lane });
  }
  flush();
  return placed;
}

/** Rebases minutes-from-midnight onto the window and clips to it. Drops what falls outside. */
export function placeInWindow(
  items: readonly PositionedEvent[],
  window: CalendarWindow,
): PositionedEvent[] {
  const result: PositionedEvent[] = [];
  for (const item of items) {
    const top = Math.max(item.topMinutes, window.startMinute);
    const bottom = Math.min(item.topMinutes + item.heightMinutes, window.endMinute);
    if (bottom <= top) continue;
    result.push({ ...item, topMinutes: top - window.startMinute, heightMinutes: bottom - top });
  }
  return result;
}

/** Whole-hour tick positions, in minutes from the window start. */
export function hourTicks(window: CalendarWindow): Array<{ hour: number; offsetMinutes: number }> {
  const ticks: Array<{ hour: number; offsetMinutes: number }> = [];
  for (let minute = window.startMinute; minute < window.endMinute; minute += HOUR) {
    ticks.push({ hour: minute / HOUR, offsetMinutes: minute - window.startMinute });
  }
  return ticks;
}

/**
 * Rounds a pointer offset (minutes from the window start) down to the pitch step and
 * returns the venue-local minute of day, or null when it is outside the window.
 */
export function minuteAtOffset(
  window: CalendarWindow,
  offsetMinutes: number,
  stepMinutes: number,
): number | null {
  const minute = window.startMinute + offsetMinutes;
  if (minute < window.startMinute || minute >= window.endMinute) return null;
  const step = Math.max(1, stepMinutes);
  return Math.floor(minute / step) * step;
}
