import { z } from 'zod';

/**
 * A slot a player picked before having an account. Kept on the device through sign-up;
 * the splash then opens the regular booking screen with it preselected.
 */
export const PENDING_BOOKING_STORAGE_KEY = '7rc.pending-booking.v1';

/** Older picks are dropped: the slot was probably taken and the intent is stale. */
export const PENDING_BOOKING_MAX_AGE_MS = 6 * 60 * 60 * 1000;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const pendingBookingSchema = z.object({
  version: z.literal(1),
  slug: z.string().min(1),
  /** `venueRouteParams` of the venue, so the booking screen renders without a refetch. */
  venueParams: z.record(z.string(), z.string()),
  pitchId: z.string().min(1),
  date: z.string().regex(DATE_KEY),
  startAt: z.string().datetime({ offset: true }),
  savedAt: z.number().int(),
});

export type PendingBooking = z.infer<typeof pendingBookingSchema>;

/** Parses stored JSON; unreadable, expired or already-started picks come back as null. */
export function parsePendingBooking(raw: string | null, now: number): PendingBooking | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = pendingBookingSchema.safeParse(value);
  if (!parsed.success) return null;
  const pick = parsed.data;
  if (now - pick.savedAt > PENDING_BOOKING_MAX_AGE_MS) return null;
  if (Date.parse(pick.startAt) <= now) return null;
  if (!pick.venueParams.venueId) return null;
  return pick;
}

/** Route params for `/reservations/new` with the picked slot preselected. */
export function pendingBookingRouteParams(pick: PendingBooking): Record<string, string> {
  return { ...pick.venueParams, pitchId: pick.pitchId, date: pick.date, startAt: pick.startAt };
}

/** `YYYY-MM-DD` plus `days`, on the calendar (no time zone involved). */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const value = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + days));
  return value.toISOString().slice(0, 10);
}
