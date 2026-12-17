/** Wall-clock helpers for a venue IANA zone. Pure: no DOM, no React, no React Native. */

/** `YYYY-MM-DD` of an instant as seen on the venue's wall clock. */
export function dateKeyInZone(instant: Date | string, timeZone: string): string {
  const date = typeof instant === 'string' ? new Date(instant) : instant;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00';
  return `${read('year')}-${read('month')}-${read('day')}`;
}

/** Minutes since local midnight (0-1439) of an instant on the venue's wall clock. */
export function minuteOfDayInZone(instant: Date | string, timeZone: string): number {
  const date = typeof instant === 'string' ? new Date(instant) : instant;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? '0');
  return read('hour') * 60 + read('minute');
}

function dateKeyToUtcNoon(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00.000Z`);
}

export function addDaysToKey(dateKey: string, days: number): string {
  const base = dateKeyToUtcNoon(dateKey);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday, matching the server `dayOfWeek`. */
export function weekdayOfKey(dateKey: string): number {
  return dateKeyToUtcNoon(dateKey).getUTCDay();
}

/** Monday of the week that contains `dateKey`. */
export function startOfWeekKey(dateKey: string): string {
  const weekday = weekdayOfKey(dateKey);
  return addDaysToKey(dateKey, weekday === 0 ? -6 : 1 - weekday);
}

/** `HH:mm` (24h; `24:00` allowed for midnight closing) to minutes. */
export function parseTimeToMinutes(time: string): number {
  const [hours = '0', minutes = '0'] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
}
