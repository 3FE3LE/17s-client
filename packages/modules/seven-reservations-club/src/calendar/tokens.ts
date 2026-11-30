import type { CalendarEventKind, CalendarTone } from './types';

/** Statuses that occupy the slot and appear as booked events. */
const BOOKED_STATUSES = ['confirmed', 'completed', 'no_show'] as const;

/** Statuses of a request that still holds the slot waiting for the owner or the deposit. */
const HOLD_STATUSES = ['pending_confirmation'] as const;

const STATUS_TONE: Record<string, CalendarTone> = {
  confirmed: 'success',
  completed: 'info',
  no_show: 'danger',
  pending_confirmation: 'warning',
};

export function eventKindForStatus(status: string): CalendarEventKind | null {
  if ((BOOKED_STATUSES as readonly string[]).includes(status)) return 'reservation';
  if ((HOLD_STATUSES as readonly string[]).includes(status)) return 'hold';
  return null;
}

export function toneForStatus(status: string): CalendarTone {
  return STATUS_TONE[status] ?? 'neutral';
}

/** Blocks are not bookable windows, not bookings: they always read as muted. */
export const BLOCK_TONE: CalendarTone = 'neutral';
