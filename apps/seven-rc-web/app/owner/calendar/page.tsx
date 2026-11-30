'use client';

import {
  addDaysToKey,
  buildCalendarEvents,
  startOfWeekKey,
  useCurrentUserRoleQuery,
  useRoleGate,
  type CalendarEvent,
  type CalendarOpeningHours,
} from '@17suit/module-seven-reservations-club/client';
import { useTranslation } from '@17suit/i18n/react';
import { AppBadge, AppButton, AppFrame } from '@17suit/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useNow } from '@/lib/use-now';
import {
  OwnerCalendar,
  columnHeading,
  type CalendarColumn,
  type EmptySlotPick,
} from '@/components/owner-calendar';
import { OwnerReservationSection } from '@/components/owner-reservation-form';
import { RowActions, useReservationActions } from '@/components/reservation-actions';
import { InlineError, InlineStatus, ListSkeleton, SelectField } from '@/components/seven-rc-ui';
import {
  useOwnerVenueBlocksQuery,
  useOwnerVenuePitchesQuery,
  useOwnerVenueReservationsQuery,
  useOwnerVenuesQuery,
  type VenueReservation,
} from '@/lib/owner-queries';
import { describeError } from '@/lib/seven-rc-errors';
import {
  dateKeyInTimeZone,
  formatDateKey,
  formatLongDate,
  formatTimeRange,
  reservationStatus,
  safeTimeZone,
} from '@/lib/seven-rc-format';

type CalendarView = 'day' | 'week';

/** Pitch opening hours are a `{ [dayOfWeek]: { openTime, closeTime } }` map. */
function pitchOpeningHours(pitch: {
  openingHours?: Record<string, { openTime?: string; closeTime?: string }>;
}): CalendarOpeningHours[] {
  return Object.entries(pitch.openingHours ?? {}).flatMap(([day, hours]) =>
    hours.openTime && hours.closeTime
      ? [{ dayOfWeek: Number(day), openTime: hours.openTime, closeTime: hours.closeTime }]
      : [],
  );
}

export default function OwnerCalendarPage() {
  const router = useRouter();
  const { t } = useTranslation('owner');
  const { role, isLoading } = useCurrentUserRoleQuery();
  useRoleGate({ required: 'OWNER', router });

  if (isLoading || role !== 'OWNER') {
    return (
      <AppFrame appName={t('calendar.title')} subtitle={t('calendar.loadingAccount')}>
        <ListSkeleton rows={3} label={t('calendar.loadingAccountLabel')} />
      </AppFrame>
    );
  }
  return <CalendarWorkspace />;
}

function CalendarWorkspace() {
  const { t, i18n } = useTranslation('owner');
  const locale = i18n.language;

  const venuesQuery = useOwnerVenuesQuery();
  const venues = venuesQuery.data ?? [];
  const [explicitVenueId, setExplicitVenueId] = useState<string | null>(null);
  const venue = venues.find((item) => item.id === explicitVenueId) ?? venues[0] ?? null;
  const venueId = venue?.id ?? null;
  const timeZone = safeTimeZone(venue?.timezone);
  const todayKey = dateKeyInTimeZone(new Date(), timeZone);

  const pitchesQuery = useOwnerVenuePitchesQuery(venueId);
  const pitches = pitchesQuery.data ?? [];
  const [explicitPitchId, setExplicitPitchId] = useState<string | null>(null);
  const weekPitch = pitches.find((item) => item.id === explicitPitchId) ?? pitches[0] ?? null;

  // Narrow screens start on the day view: a week of columns does not fit.
  const [view, setView] = useState<CalendarView>('day');
  const [explicitDay, setExplicitDay] = useState<string | null>(null);
  const day = explicitDay ?? todayKey;
  const weekStart = startOfWeekKey(day);
  const rangeFrom = view === 'day' ? day : weekStart;
  const rangeTo = view === 'day' ? day : addDaysToKey(weekStart, 6);

  const reservationsQuery = useOwnerVenueReservationsQuery(venueId, rangeFrom, rangeTo, {
    refetchOnWindowFocus: true,
  });
  const blocksQuery = useOwnerVenueBlocksQuery(venueId, rangeFrom, rangeTo, {
    refetchOnWindowFocus: true,
  });

  const events = buildCalendarEvents(reservationsQuery.data ?? [], blocksQuery.data ?? []);
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const selectedEvent = selected ? (events.find((item) => item.id === selected.id) ?? null) : null;
  // A reservation form opened from an empty gap (or the New reservation button).
  // `seq` remounts the form so a new gap replaces the previous prefill.
  const [booking, setBooking] = useState<{ seq: number; pick: EmptySlotPick | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [mountedAt] = useState(() => Date.now());
  const now = useNow() || mountedAt;
  const actions = useReservationActions({
    venueId,
    timeZone,
    now,
    onError: () => {
      void reservationsQuery.refetch();
      void blocksQuery.refetch();
    },
    onDone: ({ message }) => {
      setNotice(message);
      setSelected(null);
    },
    onPaymentRecorded: ({ message }) => setNotice(message),
  });
  const selectedReservation: VenueReservation | null =
    selectedEvent && selectedEvent.kind !== 'block'
      ? ((reservationsQuery.data ?? []).find((item) => item.id === selectedEvent.id) ?? null)
      : null;
  const startBooking = (pick: EmptySlotPick | null) => {
    setSelected(null);
    setNotice(null);
    setBooking((current) => ({ seq: (current?.seq ?? 0) + 1, pick }));
  };

  const columns: CalendarColumn[] =
    view === 'day'
      ? pitches.map((pitch) => ({
          key: pitch.id,
          dateKey: day,
          pitchId: pitch.id,
          heading: pitch.name,
          stepMinutes: pitch.startStepMinutes,
        }))
      : weekPitch
        ? Array.from({ length: 7 }, (_, index) => {
            const dateKey = addDaysToKey(weekStart, index);
            return {
              key: dateKey,
              dateKey,
              pitchId: weekPitch.id,
              stepMinutes: weekPitch.startStepMinutes,
              ...columnHeading(dateKey, locale),
            };
          })
        : [];

  const openingHours = pitches.flatMap(pitchOpeningHours);
  const step = view === 'day' ? 1 : 7;
  const loading = Boolean(venueId) && (reservationsQuery.isLoading || blocksQuery.isLoading);
  const loadError = reservationsQuery.error ?? blocksQuery.error ?? pitchesQuery.error;
  const rangeLabel =
    view === 'day'
      ? formatLongDate(day, locale)
      : t('calendar.nav.range', {
          from: formatDateKey(weekStart, { day: 'numeric', month: 'short' }, locale),
          to: formatDateKey(addDaysToKey(weekStart, 6), { day: 'numeric', month: 'short' }, locale),
        });
  const gridLabel =
    view === 'day'
      ? t('calendar.gridLabel', { pitch: venue?.name ?? '', when: rangeLabel })
      : t('calendar.weekGridLabel', { pitch: weekPitch?.name ?? '', when: rangeLabel });

  return (
    <AppFrame
      appName={t('calendar.title')}
      subtitle={venue ? t('calendar.subtitle', { venue: venue.name }) : t('calendar.noVenue')}
    >
      <p className="m-0">
        <Link href="/owner" className="text-text underline">
          {t('calendar.backToVenue')}
        </Link>
      </p>

      {venuesQuery.error ? (
        <InlineError message={describeError(venuesQuery.error, t('calendar.venuesLoadError'))} />
      ) : null}

      {venues.length > 1 ? (
        <div className="max-w-[var(--container-form)]">
          <SelectField
            label={t('calendar.venue')}
            name="calendarVenue"
            value={venue?.id ?? ''}
            onChangeValue={(value) => {
              setExplicitVenueId(value);
              setExplicitPitchId(null);
              setSelected(null);
            }}
            options={venues.map((item) => ({ value: item.id, label: item.name }))}
          />
        </div>
      ) : null}

      <form
        aria-label={t('calendar.title')}
        onSubmit={(event) => event.preventDefault()}
        className="flex flex-wrap items-end gap-sm"
      >
        <div
          className="flex flex-wrap items-center gap-xs"
          role="group"
          aria-label={t('calendar.view.label')}
        >
          {(['day', 'week'] as const).map((option) => (
            <AppButton
              key={option}
              variant={view === option ? 'primary' : 'neutral'}
              compact
              fullWidth={false}
              onPress={() => {
                setView(option);
                setSelected(null);
              }}
            >
              {t(`calendar.view.${option}`)}
            </AppButton>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-xs" role="group" aria-label={rangeLabel}>
          <AppButton
            variant="neutral"
            compact
            fullWidth={false}
            onPress={() => setExplicitDay(addDaysToKey(day, -step))}
          >
            {t('calendar.nav.previous')}
          </AppButton>
          <AppButton
            variant="neutral"
            compact
            fullWidth={false}
            onPress={() => setExplicitDay(null)}
          >
            {t('calendar.nav.today')}
          </AppButton>
          <AppButton
            variant="neutral"
            compact
            fullWidth={false}
            onPress={() => setExplicitDay(addDaysToKey(day, step))}
          >
            {t('calendar.nav.next')}
          </AppButton>
          <p
            className="m-0 text-md leading-[1.5] text-text first-letter:uppercase"
            aria-live="polite"
          >
            {rangeLabel}
          </p>
        </div>
        {view === 'week' && pitches.length > 1 ? (
          <SelectField
            label={t('calendar.pitch')}
            name="calendarPitch"
            value={weekPitch?.id ?? ''}
            onChangeValue={(value) => {
              setExplicitPitchId(value);
              setSelected(null);
            }}
            options={pitches.map((item) => ({ value: item.id, label: item.name }))}
          />
        ) : null}
        {venue && pitches.length > 0 ? (
          <AppButton variant="primary" compact fullWidth={false} onPress={() => startBooking(null)}>
            {t('calendar.book.open')}
          </AppButton>
        ) : null}
      </form>

      {loadError ? (
        <InlineError message={describeError(loadError, t('calendar.loadError'))} />
      ) : null}

      {loading || pitchesQuery.isLoading ? (
        <ListSkeleton rows={4} label={t('calendar.loadingAccountLabel')} />
      ) : venue && pitches.length === 0 ? (
        <p className="m-0 text-md leading-[1.5] text-muted">{t('calendar.noPitches')}</p>
      ) : venue ? (
        <>
          <CalendarLegend />
          <OwnerCalendar
            columns={columns}
            events={events}
            openingHours={openingHours}
            timeZone={timeZone}
            label={gridLabel}
            selectedEventId={selectedEvent?.id ?? null}
            onSelectEvent={(event) => {
              setBooking(null);
              setNotice(null);
              setSelected(event);
            }}
            onSelectEmptySlot={startBooking}
          />
          <p className="m-0 text-sm leading-[18px] text-muted">{t('calendar.book.hint')}</p>
          <InlineStatus message={notice} />
          {events.length === 0 ? (
            <p className="m-0 text-md leading-[1.5] text-muted">{t('calendar.empty')}</p>
          ) : null}
          {selectedEvent ? (
            <EventDetail
              event={selectedEvent}
              pitchName={pitches.find((item) => item.id === selectedEvent.pitchId)?.name ?? ''}
              timeZone={timeZone}
              onClose={() => setSelected(null)}
              actions={
                selectedReservation ? (
                  <RowActions
                    reservation={selectedReservation}
                    now={now}
                    onAction={(kind) => {
                      setNotice(null);
                      actions.openAction(kind, selectedReservation, 'agenda');
                    }}
                    onPayment={() => {
                      setNotice(null);
                      actions.openPayment(selectedReservation, 'agenda');
                    }}
                  />
                ) : null
              }
            />
          ) : null}
          {venue && booking ? (
            <div className="grid gap-sm">
              <div className="flex justify-end">
                <AppButton
                  variant="neutral"
                  compact
                  fullWidth={false}
                  onPress={() => setBooking(null)}
                >
                  {t('calendar.book.close')}
                </AppButton>
              </div>
              <OwnerReservationSection
                key={`${venue.id}-${booking.seq}`}
                venue={venue}
                pitches={pitches}
                timeZone={timeZone}
                todayKey={todayKey}
                prefill={
                  booking.pick
                    ? {
                        pitchId: booking.pick.pitchId,
                        date: booking.pick.dateKey,
                        minute: booking.pick.minute,
                      }
                    : {
                        date: day,
                        ...(view === 'week' && weekPitch ? { pitchId: weekPitch.id } : {}),
                      }
                }
                onCreated={() => {
                  void reservationsQuery.refetch();
                  void blocksQuery.refetch();
                }}
              />
            </div>
          ) : null}
          {actions.dialogs}
        </>
      ) : null}
    </AppFrame>
  );
}

function CalendarLegend() {
  const { t } = useTranslation('owner');
  const items = [
    { variant: 'success', label: t('calendar.legend.confirmed') },
    { variant: 'warning', label: t('calendar.legend.hold') },
    { variant: 'info', label: t('calendar.legend.completed') },
    { variant: 'destructive', label: t('calendar.legend.noShow') },
    { variant: 'neutral', label: t('calendar.legend.block') },
  ] as const;
  return (
    <ul aria-label={t('calendar.legend.title')} className="m-0 flex list-none flex-wrap gap-xs p-0">
      {items.map((item) => (
        <li key={item.label}>
          <AppBadge variant={item.variant}>{item.label}</AppBadge>
        </li>
      ))}
    </ul>
  );
}

function EventDetail({
  event,
  pitchName,
  timeZone,
  onClose,
  actions,
}: {
  event: CalendarEvent;
  pitchName: string;
  timeZone: string;
  onClose: () => void;
  actions: ReactNode;
}) {
  const { t, i18n } = useTranslation('owner');
  const locale = i18n.language;
  const isBlock = event.kind === 'block';
  const status = !isBlock && event.status ? reservationStatus(event.status, t) : null;
  const when = `${formatLongDate(dateKeyInTimeZone(event.startAt, timeZone), locale)} · ${formatTimeRange(event.startAt, event.endAt, timeZone, locale)}`;

  return (
    <section
      aria-labelledby="calendar-detail-title"
      className="grid gap-sm rounded-[var(--radius-md)] border border-border-default bg-surface-panel p-md"
    >
      <div className="flex items-start justify-between gap-sm">
        <h2 id="calendar-detail-title" className="m-0 text-lg font-semibold text-text">
          {t('calendar.detail.title')}
        </h2>
        <AppButton variant="neutral" compact fullWidth={false} onPress={onClose}>
          {t('calendar.detail.close')}
        </AppButton>
      </div>
      <dl className="m-0 grid gap-xs text-md leading-[1.5]">
        <DetailRow term={t('calendar.detail.court')} value={pitchName} />
        {isBlock ? (
          <DetailRow
            term={t('calendar.detail.reason')}
            value={event.label ?? t('calendar.detail.noReason')}
          />
        ) : (
          <DetailRow
            term={t('calendar.detail.customer')}
            value={event.label ?? t('calendar.event.noName')}
          />
        )}
        <DetailRow term={t('calendar.detail.time')} value={when} />
        {status ? (
          <div className="flex items-center gap-xs">
            <dt className="text-muted">{t('calendar.detail.status')}</dt>
            <dd className="m-0">
              <AppBadge variant={status.variant}>{status.label}</AppBadge>
            </dd>
          </div>
        ) : null}
      </dl>
      <div className="flex flex-wrap items-center gap-sm">
        {actions}
        <Link href="/owner" className="text-text underline">
          {isBlock ? t('calendar.detail.manageBlock') : t('calendar.detail.manage')}
        </Link>
      </div>
    </section>
  );
}

function DetailRow({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex flex-wrap gap-xs">
      <dt className="text-muted">{term}</dt>
      <dd className="m-0 text-text">{value}</dd>
    </div>
  );
}
