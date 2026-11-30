/**
 * Platform-neutral owner calendar model. Web and mobile render the same events with
 * the same layout; only the drawing differs.
 */

export type CalendarEventKind = 'reservation' | 'hold' | 'block';

/** Semantic color slot. Each platform maps a tone to its own theme tokens. */
export type CalendarTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

export interface CalendarEvent {
  /** Reservation id or block id. Unique inside one calendar. */
  id: string;
  kind: CalendarEventKind;
  pitchId: string;
  /** ISO instants. */
  startAt: string;
  endAt: string;
  /** Reservation status for `reservation` and `hold`; null for blocks. */
  status: string | null;
  tone: CalendarTone;
  /** Customer name, or the block reason. Never a user-facing literal. */
  label: string | null;
}

/** Visible vertical range of a day column, in minutes since local midnight. */
export interface CalendarWindow {
  startMinute: number;
  endMinute: number;
}

export interface PositionedEvent {
  event: CalendarEvent;
  /** Minutes from the window start. */
  topMinutes: number;
  heightMinutes: number;
  /** Lane inside the column when events overlap, `0..laneCount-1`. */
  lane: number;
  laneCount: number;
}
