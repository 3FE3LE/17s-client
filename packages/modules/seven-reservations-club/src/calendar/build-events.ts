import { BLOCK_TONE, eventKindForStatus, toneForStatus } from './tokens';
import type { CalendarEvent } from './types';

export interface CalendarReservationInput {
  id: string;
  pitchId: string;
  status: string;
  startAt: string;
  endAt: string;
  customerName?: string | null;
  user?: { displayName?: string | null; fullName?: string | null; name?: string | null } | null;
}

export interface CalendarBlockInput {
  id: string;
  pitchId: string;
  startAt: string;
  endAt: string;
  isActive?: boolean;
  reason?: string | null;
}

function reservationLabel(reservation: CalendarReservationInput): string | null {
  const user = reservation.user;
  return (
    reservation.customerName?.trim() ||
    user?.displayName?.trim() ||
    user?.fullName?.trim() ||
    user?.name?.trim() ||
    null
  );
}

/**
 * Reservations (confirmed, completed, no_show), holds (pending_confirmation) and active
 * blocks as one ordered event list. Rejected, cancelled and expired reservations release
 * the slot, so they are dropped.
 */
export function buildCalendarEvents(
  reservations: readonly CalendarReservationInput[],
  blocks: readonly CalendarBlockInput[],
): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const reservation of reservations) {
    const kind = eventKindForStatus(reservation.status);
    if (!kind) continue;
    events.push({
      id: reservation.id,
      kind,
      pitchId: reservation.pitchId,
      startAt: reservation.startAt,
      endAt: reservation.endAt,
      status: reservation.status,
      tone: toneForStatus(reservation.status),
      label: reservationLabel(reservation),
    });
  }
  for (const block of blocks) {
    if (block.isActive === false) continue;
    events.push({
      id: block.id,
      kind: 'block',
      pitchId: block.pitchId,
      startAt: block.startAt,
      endAt: block.endAt,
      status: null,
      tone: BLOCK_TONE,
      label: block.reason?.trim() || null,
    });
  }
  return events.sort((a, b) => a.startAt.localeCompare(b.startAt) || a.id.localeCompare(b.id));
}
