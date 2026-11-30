'use client';

import {
  computeDayWindow,
  eventsForDay,
  hourTicks,
  placeInWindow,
  type CalendarEvent,
  type CalendarOpeningHours,
  type CalendarTone,
  type CalendarWindow,
  type PositionedEvent,
} from '@17suit/module-seven-reservations-club/client';
import { useTranslation } from '@17suit/i18n/react';
import { cx } from '@17suit/ui';
import { formatDateKey, formatTimeRange, reservationStatus } from '@/lib/seven-rc-format';

/** Vertical scale: one minute is one pixel, so a 90-minute slot is 90px tall. */
const PX_PER_MINUTE = 0.9;
const GUTTER_PX = 52;
const COLUMN_MIN_PX = 132;

const TONE_CLASS: Record<CalendarTone, string> = {
  success: 'border-success bg-feedback-success-soft text-text',
  warning: 'border-warning bg-feedback-warning-soft text-text',
  danger: 'border-destructive bg-feedback-error-soft text-text',
  info: 'border-info bg-feedback-info-soft text-text',
  neutral: 'border-border-default bg-surface-inset text-muted',
};

export interface CalendarColumn {
  key: string;
  /** Venue-local `YYYY-MM-DD` shown by this column. */
  dateKey: string;
  /** Pitch shown by this column. */
  pitchId: string;
  heading: string;
  subheading?: string;
}

export interface OwnerCalendarProps {
  columns: readonly CalendarColumn[];
  events: readonly CalendarEvent[];
  openingHours: readonly CalendarOpeningHours[];
  timeZone: string;
  label: string;
  selectedEventId: string | null;
  onSelectEvent: (event: CalendarEvent) => void;
}

/** One shared window for every column so hours line up across the whole grid. */
function sharedWindow(
  columns: readonly CalendarColumn[],
  columnEvents: readonly PositionedEvent[][],
  openingHours: readonly CalendarOpeningHours[],
): CalendarWindow {
  let startMinute = Infinity;
  let endMinute = -Infinity;
  columns.forEach((column, index) => {
    const window = computeDayWindow(column.dateKey, openingHours, columnEvents[index] ?? []);
    startMinute = Math.min(startMinute, window.startMinute);
    endMinute = Math.max(endMinute, window.endMinute);
  });
  return { startMinute, endMinute };
}

export function OwnerCalendar({
  columns,
  events,
  openingHours,
  timeZone,
  label,
  selectedEventId,
  onSelectEvent,
}: OwnerCalendarProps) {
  const { i18n } = useTranslation('owner');
  const locale = i18n.language;

  const columnEvents = columns.map((column) =>
    eventsForDay(events, column.dateKey, timeZone, column.pitchId),
  );
  const window = sharedWindow(columns, columnEvents, openingHours);
  const ticks = hourTicks(window);
  const heightPx = (window.endMinute - window.startMinute) * PX_PER_MINUTE;
  const gridTemplateColumns = `${GUTTER_PX}px repeat(${columns.length}, minmax(${COLUMN_MIN_PX}px, 1fr))`;

  return (
    <section
      aria-label={label}
      className="overflow-x-auto rounded-[var(--radius-md)] border border-border-default bg-surface"
    >
      <div
        className="grid"
        style={{
          gridTemplateColumns,
          minWidth: GUTTER_PX + columns.length * COLUMN_MIN_PX,
        }}
      >
        <div aria-hidden="true" className="border-b border-border-subtle" />
        {columns.map((column) => (
          <div
            key={column.key}
            className="border-b border-l border-border-subtle px-2 py-2 text-center"
          >
            <p className="m-0 text-sm font-semibold leading-[18px] text-text first-letter:uppercase">
              {column.heading}
            </p>
            {column.subheading ? (
              <p className="m-0 text-sm leading-[18px] text-muted">{column.subheading}</p>
            ) : null}
          </div>
        ))}

        <div aria-hidden="true" className="relative" style={{ height: heightPx }}>
          {ticks.map((tick) => (
            <span
              key={tick.hour}
              className="absolute right-2 -translate-y-1/2 text-sm leading-[18px] text-muted first:translate-y-0"
              style={{ top: tick.offsetMinutes * PX_PER_MINUTE }}
            >
              {String(tick.hour).padStart(2, '0')}:00
            </span>
          ))}
        </div>

        {columns.map((column, index) => (
          <div
            key={column.key}
            className="relative border-l border-border-subtle"
            style={{ height: heightPx }}
          >
            {ticks.map((tick) => (
              <div
                key={tick.hour}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-border-subtle"
                style={{ top: tick.offsetMinutes * PX_PER_MINUTE }}
              />
            ))}
            {placeInWindow(columnEvents[index] ?? [], window).map((item) => (
              <CalendarEventButton
                key={`${column.key}-${item.event.id}`}
                item={item}
                timeZone={timeZone}
                locale={locale}
                selected={item.event.id === selectedEventId}
                onSelect={onSelectEvent}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function CalendarEventButton({
  item,
  timeZone,
  locale,
  selected,
  onSelect,
}: {
  item: PositionedEvent;
  timeZone: string;
  locale: string;
  selected: boolean;
  onSelect: (event: CalendarEvent) => void;
}) {
  const { t } = useTranslation('owner');
  const { event } = item;
  const time = formatTimeRange(event.startAt, event.endAt, timeZone, locale);
  const isBlock = event.kind === 'block';
  const title = isBlock
    ? event.label
      ? t('calendar.event.blockWithReason', { reason: event.label })
      : t('calendar.event.block')
    : (event.label ?? t('calendar.event.noName'));
  const status = isBlock || !event.status ? null : reservationStatus(event.status, t);
  const summary = t('calendar.event.summary', {
    label: title,
    status: status?.label ?? t('calendar.legend.block'),
    time,
  });

  return (
    <button
      type="button"
      aria-label={summary}
      aria-pressed={selected}
      onClick={() => onSelect(event)}
      className={cx(
        'absolute grid content-start overflow-hidden rounded-[var(--radius-sm)] border-l-4 px-1.5 py-1 text-left text-sm leading-[16px] focus-visible:outline-2 focus-visible:outline-offset-1',
        TONE_CLASS[event.tone],
        isBlock ? 'border-dashed' : null,
        selected ? 'ring-2 ring-text' : null,
      )}
      style={{
        top: item.topMinutes * PX_PER_MINUTE,
        height: Math.max(item.heightMinutes * PX_PER_MINUTE - 2, 18),
        left: `calc(${(item.lane / item.laneCount) * 100}% + 2px)`,
        width: `calc(${100 / item.laneCount}% - 4px)`,
      }}
    >
      <span className="truncate font-semibold">{title}</span>
      <span className="truncate">{time}</span>
    </button>
  );
}

/** Weekday + day number used as a column heading. */
export function columnHeading(dateKey: string, locale: string) {
  return {
    heading: formatDateKey(dateKey, { weekday: 'short' }, locale),
    subheading: formatDateKey(dateKey, { day: 'numeric', month: 'short' }, locale),
  };
}
