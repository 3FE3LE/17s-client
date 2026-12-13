'use client';

import { useTranslation } from '@17suit/i18n/react';
import type { TranslateFn } from '@17suit/i18n';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import {
  AppBadge,
  AppButton,
  AppFrame,
  AppInput,
  CalendarClock,
  CheckCircle2,
  Inbox,
  cx,
} from '@17suit/ui';
import { PitchPolicyForm } from '@/components/pitch-policy-form';
import { PitchPriceRules } from '@/components/pitch-price-rules';
import { IntegrationNotice } from '@/components/integration-notice';
import { OwnerBalances } from '@/components/owner-balances';
import { OwnerReservationSection } from '@/components/owner-reservation-form';
import { CreateVenueForm, VENUE_NAME_INPUT_ID } from '@/components/create-venue-form';
import { OpeningHoursForm } from '@/components/opening-hours-form';
import {
  RowActions,
  holdExpired,
  owesDeposit,
  useReservationActions,
  type NoticeArea,
  type OwnerActionKind,
} from '@/components/reservation-actions';
import { PitchPriceForm } from '@/components/pitch-price-form';
import { PitchActiveToggle } from '@/components/pitch-active-toggle';
import { SlotDurationForm } from '@/components/slot-duration-form';
import { VenueSettingsForm } from '@/components/venue-settings-form';
import { DepositPathCard } from '@/components/deposit-path-card';
import {
  OwnerViewNav,
  PITCH_TARGETS,
  readViewParam,
  writeViewParam,
  type OwnerView,
} from '@/components/owner-view-nav';
import { VenuePayeeForm } from '@/components/venue-payee-form';
import { PitchBlocksSection } from '@/components/pitch-blocks';
import { customerLabel } from '@/lib/owner-reservation-view';
import { CreatePitchForm } from '@/components/create-pitch-form';
import { PublishVenueForm } from '@/components/publish-venue-form';
import { VenueIdentityForm } from '@/components/venue-identity-form';
import {
  InlineError,
  InlineStatus,
  ListSkeleton,
  RefreshControl,
  SectionHeader,
  SelectField,
} from '@/components/seven-rc-ui';
import { describeError } from '@/lib/seven-rc-errors';
import {
  addDaysToDateKey,
  dateKeyInTimeZone,
  formatLongDate,
  formatMoneyMinor,
  formatSlotWhen,
  formatTime,
  formatTimeRange,
  reservationStatus,
  safeTimeZone,
  sportLabel,
} from '@/lib/seven-rc-format';
import {
  useIntegrationsQuery,
  useOwnerVenuePitchesQuery,
  useOwnerVenueReservationsQuery,
  useOwnerVenuesQuery,
  type OwnerVenue,
  type PitchWithPricing,
  type VenueReservation,
} from '@/lib/owner-queries';
import { useNow } from '@/lib/use-now';

const DEFAULT_RANGE_DAYS = 7;
const DEFAULT_HORIZON_DAYS = 30;
const PENDING_POLL_MS = 30_000;
const SETTLED_ROW_MS = 2_500;
const PENDING_HEADING_ID = 'pendientes-title';
const TODAY_HEADING_ID = 'hoy-title';
const INACTIVE_STATUSES = new Set(['cancelled', 'rejected', 'expired']);

type SettledOutcome = 'confirmed' | 'rejected';
function pendingRowId(reservationId: string) {
  return `pendiente-${reservationId}`;
}

/** Moves focus to a row or heading that may not be focusable by default. */
function focusById(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex', '-1');
  element.focus();
}

/** Focus target for content that replaces what the owner was using. */
function focusOnMount(node: HTMLElement | null) {
  node?.focus();
}

export default function OwnerPage() {
  const { t } = useTranslation('owner');
  const venuesQuery = useOwnerVenuesQuery();

  // "My venues" with nothing to manage yet opens the setup wizard.
  if (venuesQuery.isSuccess && venuesQuery.data.length === 0) redirect('/start');

  if (venuesQuery.isPending) {
    return (
      <AppFrame appName={t('page.title')} subtitle={t('page.loadingAccount')}>
        <ListSkeleton rows={3} label={t('page.loadingAccountLabel')} />
      </AppFrame>
    );
  }

  return <OwnerWorkspace />;
}

interface SetupItem {
  key: string;
  label: string;
  description: string;
  done: boolean;
  /** Heading id of the form that completes the step; null while a prior step is missing. */
  target: string | null;
  /** Pitch that still lacks this step, selected before focusing its form. */
  pitchId?: string | undefined;
}

function OwnerWorkspace() {
  const { t, i18n } = useTranslation('owner');
  const locale = i18n.language;
  const venuesQuery = useOwnerVenuesQuery();
  const integrationsQuery = useIntegrationsQuery();
  const venues = venuesQuery.data ?? [];
  const [explicitVenueId, setExplicitVenueId] = useState<string | null>(null);
  const selectedVenue = venues.find((venue) => venue.id === explicitVenueId) ?? venues[0] ?? null;
  const venueId = selectedVenue?.id ?? null;
  const timeZone = safeTimeZone(selectedVenue?.timezone);
  const todayKey = dateKeyInTimeZone(new Date(), timeZone);
  const [mountedAt] = useState(() => Date.now());
  const tick = useNow();
  const now = tick || mountedAt;

  const pitchesQuery = useOwnerVenuePitchesQuery(venueId);
  const pitches = pitchesQuery.data ?? [];

  const [explicitFrom, setExplicitFrom] = useState<string | null>(null);
  const [explicitTo, setExplicitTo] = useState<string | null>(null);
  const dateFrom = explicitFrom ?? todayKey;
  const dateTo = explicitTo ?? addDaysToDateKey(todayKey, DEFAULT_RANGE_DAYS);
  const reservationsQuery = useOwnerVenueReservationsQuery(venueId, dateFrom, dateTo, {
    refetchOnWindowFocus: true,
  });
  const reservations = reservationsQuery.data ?? [];

  // Pending requests ignore the agenda range: fetch the whole bookable window so a
  // request made 8–14 days ahead is never hidden. Polls only while the tab is
  // visible (refetchIntervalInBackground: false) and refetches on focus.
  const horizonDays = Math.max(1, selectedVenue?.bookingHorizonDays ?? DEFAULT_HORIZON_DAYS);
  const pendingQuery = useOwnerVenueReservationsQuery(
    venueId,
    todayKey,
    addDaysToDateKey(todayKey, horizonDays),
    {
      refetchOnWindowFocus: true,
      refetchOnMount: true,
      refetchInterval: PENDING_POLL_MS,
      refetchIntervalInBackground: false,
    },
  );

  const [notice, setNotice] = useState<{ area: NoticeArea; message: string } | null>(null);
  // Rows just confirmed/rejected stay visible briefly with their outcome, so the
  // result shows where the owner was looking instead of the row simply vanishing.
  const [settled, setSettled] = useState<
    Record<string, { reservation: VenueReservation; outcome: SettledOutcome }>
  >({});

  // The panel is split in views (Hoy, Reservas, Ajustes, Canchas); one page held
  // everything and ran ~14,700 px on a phone. The view lives in ?view= so a
  // refresh or a link keeps it; null follows setup (Ajustes while incomplete).
  const [explicitView, setExplicitView] = useState<OwnerView | null>(readViewParam);
  const [configPitchId, setConfigPitchId] = useState<string | null>(null);

  const pitchesReady = pitchesQuery.data !== undefined;
  const hasVenue = venues.length > 0;
  const hasPitch = pitches.length > 0;
  // Readiness is computed by the server; the checklist only renders it.
  const readiness = selectedVenue?.readiness;
  const pitchesMissing = (codes: string[]) =>
    pitches.filter((pitch) =>
      readiness?.pitches
        .find((entry) => entry.pitchId === pitch.id)
        ?.missing.some((code) => codes.includes(code)),
    );
  const withoutHours = pitchesMissing(['noOpeningHours', 'noSlots']);
  const withoutDuration = pitchesMissing(['durationOutOfRange']);
  const withoutPrice = pitchesMissing(['priceMissing']);
  const missingIn = (missing: PitchWithPricing[]) =>
    missing.length > 0 && pitches.length > 1
      ? ` ${t('page.setup.missingIn', { pitches: missing.map((pitch) => pitch.name).join(', ') })}`
      : '';
  const publishMissing = [
    ...(hasPitch ? [] : [t('page.publishMissing.pitch')]),
    ...(hasPitch && withoutDuration.length > 0
      ? [
          t('page.publishMissing.duration', {
            pitches: withoutDuration.map((pitch) => pitch.name).join(', '),
          }),
        ]
      : []),
    ...(hasPitch && withoutHours.length > 0
      ? [
          t('page.publishMissing.hours', {
            pitches: withoutHours.map((pitch) => pitch.name).join(', '),
          }),
        ]
      : []),
    ...(hasPitch && withoutPrice.length > 0
      ? [
          t('page.publishMissing.price', {
            pitches: withoutPrice.map((pitch) => pitch.name).join(', '),
          }),
        ]
      : []),
    ...(readiness?.missing.includes('timezoneInvalid') ? [t('page.publishMissing.timezone')] : []),
    ...(readiness?.missing.includes('payeeMissing') ? [t('page.publishMissing.payment')] : []),
  ];
  const setupItems: SetupItem[] = [
    {
      key: 'complejo',
      label: t('page.setup.venue.label'),
      description: t('page.setup.venue.description'),
      done: hasVenue,
      target: 'crear-complejo-title',
    },
    {
      key: 'cancha',
      label: t('page.setup.pitch.label'),
      description: t('page.setup.pitch.description'),
      done: hasPitch,
      target: hasVenue ? 'crear-cancha-title' : null,
    },
    {
      key: 'horarios',
      label: t('page.setup.hours.label'),
      description: `${t('page.setup.hours.description')}${missingIn(withoutHours)}`,
      done: hasPitch && withoutHours.length === 0,
      target: hasPitch ? 'horarios-title' : null,
      pitchId: withoutHours[0]?.id,
    },
    {
      key: 'precio',
      label: t('page.setup.price.label'),
      description: `${t('page.setup.price.description')}${missingIn(withoutPrice)}`,
      done: hasPitch && withoutPrice.length === 0,
      target: hasPitch ? 'precio-title' : null,
      pitchId: withoutPrice[0]?.id,
    },
    {
      key: 'ajustes',
      label: t('page.setup.settings.label'),
      description: t('page.setup.settings.description'),
      done: Boolean(selectedVenue?.contactPhone && !readiness?.missing.includes('payeeMissing')),
      target: hasVenue ? 'ajustes-title' : null,
    },
    {
      key: 'publicar',
      label: t('page.setup.publish.label'),
      description: publishMissing.length
        ? t('page.setup.publish.missing', { items: publishMissing.join('; ') })
        : t('page.setup.publish.description'),
      done: Boolean(selectedVenue?.isPublished),
      target: hasVenue ? 'publicar-title' : null,
    },
  ];
  const setupKnown = !venuesQuery.isLoading && !venuesQuery.error && (!hasVenue || pitchesReady);
  const setupIncomplete = setupKnown && setupItems.some((item) => !item.done);

  // Last known setup state, adjusted during render. It holds steady while queries load,
  // and hands Configuración back to automatic open/closed when setup starts or finishes.
  const [setup, setSetup] = useState({ venueId, known: false, needed: false, finished: false });
  if (
    setupKnown &&
    (!setup.known || setup.venueId !== venueId || setup.needed !== setupIncomplete)
  ) {
    const sameVenue = setup.known && setup.venueId === venueId;
    setSetup({
      venueId,
      known: true,
      needed: setupIncomplete,
      finished: sameVenue && setup.needed && !setupIncomplete,
    });
    // Starting or finishing setup hands the view back to the default; the first
    // reading after load does not, so ?view= from the URL survives a refresh.
    if (sameVenue && setup.needed !== setupIncomplete) setExplicitView(null);
  }
  const needsSetup = setup.needed;
  const view: OwnerView = explicitView ?? (needsSetup ? 'setup' : 'today');
  function showView(next: OwnerView) {
    setExplicitView(next);
    writeViewParam(next);
  }

  const horizonEnd = addDaysToDateKey(todayKey, horizonDays);
  // Shortening the horizon does not cancel requests already made past it: those still
  // surface here when the agenda range reaches them.
  const pending = [
    ...(pendingQuery.data ?? []),
    ...reservations.filter(
      (reservation) => dateKeyInTimeZone(reservation.startAt, timeZone) > horizonEnd,
    ),
  ]
    .filter(
      (reservation) => reservation.status === 'pending_confirmation' && !settled[reservation.id],
    )
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
  const pendingRows = [
    ...pending.map((reservation) => ({ reservation, outcome: null as SettledOutcome | null })),
    ...Object.values(settled),
  ].sort((a, b) => a.reservation.startAt.localeCompare(b.reservation.startAt));
  const pendingToday = pending.filter(
    (reservation) => dateKeyInTimeZone(reservation.startAt, timeZone) === todayKey,
  ).length;
  // The agenda lists settled bookings only; pending requests live in their own section.
  const inAgenda = (reservation: VenueReservation) =>
    !INACTIVE_STATUSES.has(reservation.status) && reservation.status !== 'pending_confirmation';
  const agenda = reservations.filter(inAgenda);
  // Today comes from the polled window, which always starts today: the date filter
  // below must not be able to empty "Agenda de hoy".
  const today = (pendingQuery.data ?? []).filter(
    (reservation) =>
      inAgenda(reservation) && dateKeyInTimeZone(reservation.startAt, timeZone) === todayKey,
  );
  const upcomingByDay = new Map<string, VenueReservation[]>();
  for (const reservation of agenda) {
    const key = dateKeyInTimeZone(reservation.startAt, timeZone);
    if (key === todayKey) continue;
    upcomingByDay.set(key, [...(upcomingByDay.get(key) ?? []), reservation]);
  }

  /** Opens Configuración and moves focus to the form that completes a step. */
  function goToSetup(targetId: string, pitchId?: string) {
    // Commit first: the view and the pitch must be mounted before their heading takes focus.
    flushSync(() => {
      showView(PITCH_TARGETS.has(targetId) ? 'pitches' : 'setup');
      if (pitchId) setConfigPitchId(pitchId);
    });
    if (targetId === 'crear-complejo-title') {
      document.getElementById(VENUE_NAME_INPUT_ID)?.focus();
      return;
    }
    focusById(targetId);
  }

  function refreshAll() {
    void pendingQuery.refetch();
    void reservationsQuery.refetch();
  }

  const actions = useReservationActions({
    venueId,
    timeZone,
    now,
    onError: refreshAll,
    onDone: ({ kind, reservation, area, message }) => {
      setNotice({ area, message });
      if (kind === 'confirm') settleRow(reservation, 'confirmed');
      if (kind === 'reject') settleRow(reservation, 'rejected');
      // These remove the row or its menu, so focus moves to where the result is announced.
      if (kind === 'cancel' || kind === 'cancel_series' || kind === 'no_show')
        focusById(TODAY_HEADING_ID);
    },
    onPaymentRecorded: ({ reservation, area, message, confirmed }) => {
      setNotice({ area, message });
      if (confirmed) settleRow(reservation, 'confirmed');
      else if (reservation.status === 'no_show') focusById(TODAY_HEADING_ID);
    },
  });
  const openAction = (kind: OwnerActionKind, reservation: VenueReservation, area: NoticeArea) => {
    setNotice(null);
    actions.openAction(kind, reservation, area);
  };
  const openPayment = (reservation: VenueReservation, area: NoticeArea) => {
    setNotice(null);
    actions.openPayment(reservation, area);
  };

  /** Shows the outcome on the row, moves focus on, then drops the row. */
  function settleRow(reservation: VenueReservation, outcome: SettledOutcome) {
    const index = pending.findIndex((item) => item.id === reservation.id);
    const remaining = pending.filter((item) => item.id !== reservation.id);
    const next = remaining[index] ?? remaining[index - 1] ?? null;
    setSettled((current) => ({ ...current, [reservation.id]: { reservation, outcome } }));
    focusById(next ? pendingRowId(next.id) : PENDING_HEADING_ID);
    setTimeout(() => {
      setSettled((current) => {
        const rest = { ...current };
        delete rest[reservation.id];
        return rest;
      });
    }, SETTLED_ROW_MS);
  }

  if (venuesQuery.isLoading) {
    return (
      <AppFrame appName={t('page.title')} subtitle={t('page.loadingVenues')}>
        <ListSkeleton rows={3} label={t('page.loadingVenuesLabel')} />
      </AppFrame>
    );
  }

  const reservationsBusy = Boolean(venueId) && reservationsQuery.isLoading;
  const reservationsError = reservationsQuery.error
    ? describeError(reservationsQuery.error, t('page.agendaLoadError'))
    : null;
  const todayError = pendingQuery.error
    ? describeError(pendingQuery.error, t('page.agendaLoadError'))
    : null;
  const pendingBusy = Boolean(venueId) && pendingQuery.isLoading;
  const pendingError = pendingQuery.error
    ? describeError(pendingQuery.error, t('page.pending.loadError'))
    : null;
  return (
    <AppFrame
      appName={t('page.title')}
      subtitle={
        selectedVenue ? t('page.subtitle', { venue: selectedVenue.name }) : t('page.subtitleEmpty')
      }
    >
      {venuesQuery.error ? (
        <div className="grid gap-sm">
          <InlineError message={describeError(venuesQuery.error, t('page.venuesLoadError'))} />
          <AppButton variant="neutral" fullWidth={false} onPress={() => void venuesQuery.refetch()}>
            {t('page.retry')}
          </AppButton>
        </div>
      ) : null}

      {venues.length > 1 ? (
        <div className="max-w-[var(--container-form)]">
          <SelectField
            label={t('page.venue')}
            name="complejo"
            value={selectedVenue?.id ?? ''}
            onChangeValue={(value) => {
              setExplicitVenueId(value);
              setExplicitFrom(null);
              setExplicitTo(null);
            }}
            options={venues.map((venue) => ({ value: venue.id, label: venue.name }))}
          />
        </div>
      ) : null}

      {selectedVenue ? (
        <p className="m-0">
          <Link href="/owner/calendar" className="text-text underline">
            {t('page.calendarLink')}
          </Link>
          {' · '}
          <Link href="/owner/reports" className="text-text underline">
            {t('page.reportsLink')}
          </Link>
          {' · '}
          <Link href="/owner/customers" className="text-text underline">
            {t('page.customersLink')}
          </Link>
        </p>
      ) : null}

      {setupIncomplete ? <SetupChecklist items={setupItems} onGo={goToSetup} /> : null}

      {setup.finished && setup.venueId === venueId ? (
        <p
          ref={focusOnMount}
          tabIndex={-1}
          className="m-0 inline-flex items-center gap-sm text-md leading-[1.5] text-text"
        >
          <CheckCircle2 size={18} aria-hidden className="text-success" />
          {t('page.setup.finished')}
        </p>
      ) : null}

      <OwnerViewNav view={view} onSelect={showView} />

      {selectedVenue && view === 'today' ? (
        <>
          <section aria-labelledby={PENDING_HEADING_ID} className="grid gap-md">
            <SectionHeader
              id={PENDING_HEADING_ID}
              title={`${t('page.pending.title')}${pending.length > 0 ? ` (${pending.length})` : ''}`}
              description={t('page.pending.description', { count: horizonDays })}
              aside={
                venueId ? (
                  <RefreshControl
                    dataUpdatedAt={pendingQuery.dataUpdatedAt}
                    isFetching={pendingQuery.isFetching}
                    onRefresh={refreshAll}
                  />
                ) : null
              }
            />
            <InlineStatus message={notice?.area === 'pending' ? notice.message : null} />
            {pendingBusy ? (
              <ListSkeleton rows={2} label={t('page.pending.loading')} />
            ) : pendingError ? (
              <div className="grid gap-sm">
                <InlineError message={pendingError} />
                <AppButton
                  variant="neutral"
                  fullWidth={false}
                  onPress={() => void pendingQuery.refetch()}
                >
                  {t('page.retry')}
                </AppButton>
              </div>
            ) : pendingRows.length === 0 ? (
              <p className="m-0 inline-flex items-center gap-sm text-md leading-[1.5] text-muted">
                <Inbox size={18} aria-hidden />
                {t('page.pending.empty')}
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-sm p-0">
                {pendingRows.map(({ reservation, outcome }) => (
                  <li
                    key={reservation.id}
                    id={pendingRowId(reservation.id)}
                    tabIndex={-1}
                    aria-label={t('page.pending.rowLabel', { name: customerLabel(reservation, t) })}
                    className={cx(
                      'grid gap-sm rounded-[var(--radius-lg)] border bg-background p-md transition-colors md:grid-cols-[minmax(0,1fr)_auto] md:items-center',
                      outcome === 'confirmed'
                        ? 'border-success/60 bg-feedback-success-soft'
                        : outcome === 'rejected'
                          ? 'border-border-default opacity-70'
                          : 'border-border-strong',
                    )}
                  >
                    <ReservationDetails
                      reservation={reservation}
                      timeZone={timeZone}
                      now={now}
                      showDate
                      pendingInfo={outcome === null}
                      hideStatus={outcome !== null}
                    />
                    {outcome ? (
                      <p className="m-0 inline-flex items-center gap-xs text-md font-bold leading-[1.3] text-text">
                        {outcome === 'confirmed' ? (
                          <>
                            <CheckCircle2 size={18} aria-hidden className="text-success" />
                            {t('page.pending.confirmed')}
                          </>
                        ) : (
                          t('page.pending.rejected')
                        )}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-sm md:justify-end">
                        <AppButton
                          variant="success"
                          compact
                          fullWidth={false}
                          onPress={() => openAction('confirm', reservation, 'pending')}
                        >
                          {t('page.pending.confirm')}
                        </AppButton>
                        <AppButton
                          variant="neutral"
                          compact
                          fullWidth={false}
                          onPress={() => openAction('reject', reservation, 'pending')}
                        >
                          {t('page.pending.reject')}
                        </AppButton>
                        {owesDeposit(reservation) && !holdExpired(reservation, now) ? (
                          <AppButton
                            variant="neutral"
                            compact
                            fullWidth={false}
                            onPress={() => openPayment(reservation, 'pending')}
                          >
                            {t('page.pending.recordDeposit')}
                          </AppButton>
                        ) : null}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby={TODAY_HEADING_ID} className="mt-lg grid gap-md">
            <SectionHeader
              id={TODAY_HEADING_ID}
              title={t('page.today.title')}
              description={`${formatLongDate(todayKey, locale)} · ${t('page.today.confirmedBookings')}`}
            />
            <InlineStatus message={notice?.area === 'agenda' ? notice.message : null} />
            {pendingBusy ? (
              <ListSkeleton rows={2} label={t('page.today.loading')} />
            ) : todayError ? (
              <div className="grid gap-sm">
                <InlineError message={todayError} />
                <AppButton
                  variant="neutral"
                  fullWidth={false}
                  onPress={() => void pendingQuery.refetch()}
                >
                  {t('page.retry')}
                </AppButton>
              </div>
            ) : today.length === 0 ? (
              <div className="grid gap-xs">
                <p className="m-0 inline-flex items-center gap-sm text-md font-bold leading-[1.5] text-text">
                  <CalendarClock size={18} aria-hidden />
                  {pendingToday > 0 ? t('page.today.noneYet') : t('page.today.none')}
                </p>
                <p className="m-0 text-md leading-[1.5] text-muted">
                  {pendingToday > 0
                    ? t('page.today.waiting', { count: pendingToday })
                    : t('page.today.emptyHint')}
                </p>
              </div>
            ) : (
              <AgendaList
                reservations={today}
                timeZone={timeZone}
                now={now}
                onAction={(kind, reservation) => openAction(kind, reservation, 'agenda')}
                onPayment={(reservation) => openPayment(reservation, 'agenda')}
              />
            )}
          </section>

          <OwnerBalances
            key={selectedVenue.id}
            venueId={selectedVenue.id}
            timeZone={timeZone}
            todayKey={todayKey}
            onRecordPayment={(reservation) => openPayment(reservation, 'agenda')}
          />
        </>
      ) : null}

      {selectedVenue && view === 'bookings' ? (
        <>
          <section aria-labelledby="proximos-title" className="grid gap-md">
            <SectionHeader
              id="proximos-title"
              title={t('page.upcoming.title')}
              description={t('page.upcoming.description')}
            />
            <fieldset className="m-0 grid max-w-[var(--container-form)] grid-cols-2 gap-sm border-0 p-0">
              <legend className="mb-xs p-0 text-sm leading-[1.5] text-muted">
                {t('page.upcoming.dates')}
              </legend>
              <AppInput
                type="date"
                name="desde"
                label={t('page.upcoming.from')}
                value={dateFrom}
                min={todayKey}
                max={dateTo}
                onChangeText={(value) => setExplicitFrom(value || null)}
              />
              <AppInput
                type="date"
                name="hasta"
                label={t('page.upcoming.to')}
                value={dateTo}
                min={dateFrom}
                onChangeText={(value) => setExplicitTo(value || null)}
              />
            </fieldset>
            {reservationsBusy ? (
              <ListSkeleton rows={2} label={t('page.upcoming.loading')} />
            ) : reservationsError ? (
              <div className="grid gap-sm">
                <InlineError message={reservationsError} />
                <AppButton
                  variant="neutral"
                  fullWidth={false}
                  onPress={() => void reservationsQuery.refetch()}
                >
                  {t('page.retry')}
                </AppButton>
              </div>
            ) : upcomingByDay.size === 0 ? (
              <p className="m-0 text-md leading-[1.5] text-muted">{t('page.upcoming.empty')}</p>
            ) : (
              <div className="grid gap-md">
                {[...upcomingByDay.entries()]
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([dateKey, dayReservations]) => (
                    <div key={dateKey} className="grid gap-sm">
                      <h3 className="m-0 font-arvo text-md leading-[1.3] text-text first-letter:uppercase">
                        {formatLongDate(dateKey, locale)}
                      </h3>
                      <AgendaList
                        reservations={dayReservations}
                        timeZone={timeZone}
                        now={now}
                        onAction={(kind, reservation) => openAction(kind, reservation, 'agenda')}
                        onPayment={(reservation) => openPayment(reservation, 'agenda')}
                      />
                    </div>
                  ))}
              </div>
            )}
          </section>

          {pitchesReady ? (
            <>
              <OwnerReservationSection
                key={`reserva-${selectedVenue.id}`}
                venue={selectedVenue}
                pitches={pitches}
                timeZone={timeZone}
                todayKey={todayKey}
              />
              <PitchBlocksSection
                key={selectedVenue.id}
                pitches={pitches}
                timeZone={timeZone}
                todayKey={todayKey}
              />
            </>
          ) : null}
        </>
      ) : null}

      {view === 'setup' ? (
        <div className="grid gap-xl">
          {selectedVenue ? (
            <>
              <DepositPathCard venue={selectedVenue} onGo={goToSetup} />
              <VenueIdentityForm key={`identity-${selectedVenue.id}`} venue={selectedVenue} />
              <VenueSettingsForm key={selectedVenue.id} venue={selectedVenue} />
              <VenuePayeeForm key={`payee-${selectedVenue.id}`} venue={selectedVenue} />
              <PublishVenueForm
                key={`publish-${selectedVenue.id}`}
                venue={selectedVenue}
                missing={publishMissing}
              />
            </>
          ) : null}
          <IntegrationNotice items={integrationsQuery.data ?? []} />
          <CreateVenueForm onCreated={(id) => setExplicitVenueId(id)} />
        </div>
      ) : null}

      {selectedVenue && view === 'pitches' ? (
        <div className="grid gap-xl">
          <PitchConfig
            venueId={selectedVenue.id}
            venue={selectedVenue}
            currency={selectedVenue.currency}
            pitches={pitches}
            selectedId={configPitchId}
            onSelect={setConfigPitchId}
            isLoading={pitchesQuery.isLoading}
            error={
              pitchesQuery.error && !pitchesReady
                ? describeError(pitchesQuery.error, t('page.config.pitchesLoadError'))
                : null
            }
            onRetry={() => void pitchesQuery.refetch()}
          />
          <CreatePitchForm venueId={selectedVenue.id} venueName={selectedVenue.name} />
        </div>
      ) : null}

      {actions.dialogs}
    </AppFrame>
  );
}

function SetupChecklist({
  items,
  onGo,
}: {
  items: SetupItem[];
  onGo: (targetId: string, pitchId?: string) => void;
}) {
  const { t } = useTranslation('owner');
  const doneCount = items.filter((item) => item.done).length;
  return (
    <section
      aria-labelledby="setup-title"
      className="grid gap-md rounded-[var(--radius-lg)] border border-border-strong bg-background p-md"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-sm">
        <h2 id="setup-title" className="m-0 font-arvo text-lg leading-[1.3] text-text">
          {t('page.setup.title')}
        </h2>
        <p className="m-0 text-sm leading-[18px] tabular-nums text-muted">
          {t('page.setup.progress', { done: doneCount, total: items.length })}
        </p>
      </div>
      <ol className="m-0 grid list-none gap-xs p-0">
        {items.map((item) => (
          <li
            key={item.key}
            className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-sm border-t border-border-default py-sm first:border-t-0 first:pt-0"
          >
            {item.done ? (
              <CheckCircle2 size={18} aria-hidden className="text-success" />
            ) : (
              <span
                aria-hidden
                className="h-[18px] w-[18px] rounded-full border-2 border-border-strong"
              />
            )}
            <div className="grid min-w-0 gap-[2px]">
              <p
                className={cx(
                  'm-0 font-bold leading-[1.3]',
                  item.done ? 'text-muted' : 'text-text',
                )}
              >
                {item.label}
                <span className="sr-only">
                  {item.done ? ` ${t('page.setup.doneSr')}` : ` ${t('page.setup.pendingSr')}`}
                </span>
              </p>
              {item.done ? null : (
                <p className="m-0 text-sm leading-[18px] text-muted">{item.description}</p>
              )}
            </div>
            {item.done ? null : item.target ? (
              <button
                type="button"
                className="min-h-11 cursor-pointer border-0 bg-transparent px-xs text-sm font-bold text-text underline underline-offset-4"
                onClick={() => item.target && onGo(item.target, item.pitchId)}
              >
                {t('page.setup.complete')}
                <span className="sr-only"> {item.label.toLowerCase()}</span>
              </button>
            ) : (
              <span className="text-sm leading-[18px] text-muted">{t('page.setup.later')}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function holdLabel(
  holdExpiresAt: string,
  timeZone: string,
  now: number,
  t: TranslateFn,
  locale: string,
): string {
  const expired = new Date(holdExpiresAt).getTime() <= now;
  const sameDay =
    dateKeyInTimeZone(holdExpiresAt, timeZone) === dateKeyInTimeZone(new Date(now), timeZone);
  const time = formatTime(holdExpiresAt, timeZone, locale);
  const when = sameDay
    ? time
    : t('page.hold.atDate', {
        time,
        date: formatLongDate(dateKeyInTimeZone(holdExpiresAt, timeZone), locale),
      });
  return expired ? t('page.hold.expired', { when }) : t('page.hold.expires', { when });
}

function ReservationDetails({
  reservation,
  timeZone,
  now,
  showDate = false,
  hideStatus = false,
  pendingInfo = false,
}: {
  reservation: VenueReservation;
  timeZone: string;
  now: number;
  showDate?: boolean;
  hideStatus?: boolean;
  pendingInfo?: boolean;
}) {
  const { t, i18n } = useTranslation('owner');
  const locale = i18n.language;
  const status = reservationStatus(reservation.status, t);
  const meta = [
    reservation.priceMinor > 0
      ? formatMoneyMinor(reservation.priceMinor, reservation.currency, locale)
      : t('page.details.priceUndefined'),
    !pendingInfo && reservation.depositMinor > 0
      ? t('page.details.deposit', {
          amount: formatMoneyMinor(reservation.depositMinor, reservation.currency, locale),
        })
      : null,
    reservation.paidMinor > 0
      ? t('page.details.paid', {
          amount: formatMoneyMinor(reservation.paidMinor, reservation.currency, locale),
        })
      : null,
    reservation.invitedCount > 0
      ? t('page.details.guests', { count: reservation.invitedCount })
      : null,
  ].filter(Boolean);
  const phone = reservation.customerPhone?.trim() || null;
  return (
    <div className="grid min-w-0 gap-xs">
      <div className="flex flex-wrap items-center gap-sm">
        <p className="m-0 break-words font-bold leading-[1.3] text-text">
          {customerLabel(reservation, t)}
        </p>
        {hideStatus ? null : <AppBadge variant={status.variant}>{status.label}</AppBadge>}
      </div>
      <p className="m-0 text-md leading-[1.5] text-text first-letter:uppercase">
        {reservation.pitch.name} ·{' '}
        {showDate
          ? formatSlotWhen(reservation.startAt, reservation.endAt, timeZone, locale)
          : formatTimeRange(reservation.startAt, reservation.endAt, timeZone, locale)}
      </p>
      {pendingInfo ? (
        <p className="m-0 text-sm leading-[18px] text-text">
          {reservation.holdExpiresAt ? (
            <span className="font-bold">
              {holdLabel(reservation.holdExpiresAt, timeZone, now, t, locale)}
            </span>
          ) : null}
          {reservation.holdExpiresAt && reservation.depositMinor > 0 ? ' · ' : null}
          {reservation.depositMinor > 0
            ? owesDeposit(reservation)
              ? t('page.details.depositUnrecorded', {
                  amount: formatMoneyMinor(reservation.depositMinor, reservation.currency, locale),
                })
              : t('page.details.depositRecorded', {
                  amount: formatMoneyMinor(reservation.depositMinor, reservation.currency, locale),
                })
            : null}
        </p>
      ) : null}
      {meta.length > 0 || phone ? (
        <p className="m-0 text-sm leading-[18px] text-muted">
          {meta.join(' · ')}
          {meta.length > 0 && phone ? ' · ' : null}
          {phone ? (
            <a
              href={`tel:${phone.replace(/[^\d+]/g, '')}`}
              className="text-text underline underline-offset-2"
            >
              {phone}
            </a>
          ) : null}
        </p>
      ) : null}
      {reservation.notes ? (
        <p className="m-0 break-words text-sm leading-[18px] text-muted">
          {t('page.details.note')} {reservation.notes}
        </p>
      ) : null}
    </div>
  );
}

function AgendaList({
  reservations,
  timeZone,
  now,
  onAction,
  onPayment,
}: {
  reservations: VenueReservation[];
  timeZone: string;
  now: number;
  onAction: (kind: OwnerActionKind, reservation: VenueReservation) => void;
  onPayment: (reservation: VenueReservation) => void;
}) {
  return (
    <ul className="m-0 grid list-none gap-sm p-0">
      {[...reservations]
        .sort((a, b) => a.startAt.localeCompare(b.startAt))
        .map((reservation) => (
          <li
            key={reservation.id}
            className="grid gap-sm rounded-[var(--radius-lg)] border border-border-default bg-background p-md sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
          >
            <ReservationDetails reservation={reservation} timeZone={timeZone} now={now} />
            <RowActions
              reservation={reservation}
              now={now}
              onAction={(kind) => onAction(kind, reservation)}
              onPayment={() => onPayment(reservation)}
            />
          </li>
        ))}
    </ul>
  );
}

/** One pitch picker drives price, weekly hours and slot length, each saved on its own. */
function PitchConfig({
  venueId,
  venue,
  currency,
  pitches,
  selectedId,
  onSelect,
  isLoading,
  error,
  onRetry,
}: {
  venueId: string;
  venue: OwnerVenue;
  currency: string;
  pitches: PitchWithPricing[];
  selectedId: string | null;
  onSelect: (pitchId: string) => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { t } = useTranslation('owner');
  const { t: tv } = useTranslation('venue');
  const pitch = pitches.find((item) => item.id === selectedId) ?? pitches[0] ?? null;

  if (isLoading) return <ListSkeleton rows={1} label={t('page.config.loadingPitches')} />;
  if (error) {
    return (
      <div className="grid gap-sm">
        <InlineError message={error} />
        <AppButton variant="neutral" fullWidth={false} onPress={onRetry}>
          {t('page.retry')}
        </AppButton>
      </div>
    );
  }
  if (!pitch) {
    return (
      <p id="horarios-title" className="m-0 text-md leading-[1.5] text-muted">
        {t('page.config.noPitch')}
      </p>
    );
  }

  return (
    <div className="grid gap-lg">
      {pitches.length > 1 ? (
        <div className="max-w-[var(--container-form)]">
          <SelectField
            label={t('page.config.pitchToConfigure')}
            name="pitch"
            value={pitch.id}
            onChangeValue={onSelect}
            options={pitches.map((item) => ({
              value: item.id,
              label: `${item.name} · ${sportLabel(item.sportType, t)}${item.isActive ? '' : ` · ${tv('pitchActive.badge')}`}`,
            }))}
          />
        </div>
      ) : (
        <p className="m-0 text-md font-bold leading-[1.5] text-text">
          {pitch.name} · {sportLabel(pitch.sportType, t)}
        </p>
      )}
      <PitchPriceForm
        key={`precio-${pitch.id}`}
        venueId={venueId}
        currency={currency}
        pitch={pitch}
      />
      <PitchPriceRules
        key={`tarifas-${pitch.id}-${JSON.stringify(pitch.priceRules)}-${pitch.basePriceMinor}`}
        venueId={venueId}
        currency={currency}
        pitch={pitch}
      />
      <PitchPolicyForm
        key={`condiciones-${pitch.id}-${pitch.depositPercent}-${pitch.depositFromMinutes}-${pitch.holdMinutes}-${pitch.cancellationWindowHours}-${pitch.paymentInstructions}-${pitch.lateCancelDeposit}-${pitch.noShowDeposit}-${pitch.conditionsText}`}
        venueId={venueId}
        venue={venue}
        pitch={pitch}
      />
      <OpeningHoursForm key={`horas-${pitch.id}`} venueId={venueId} pitch={pitch} />
      <SlotDurationForm key={`turno-${pitch.id}`} venueId={venueId} pitch={pitch} />
      <PitchActiveToggle
        key={`activa-${pitch.id}-${pitch.isActive}`}
        venueId={venueId}
        pitch={pitch}
      />
    </div>
  );
}
