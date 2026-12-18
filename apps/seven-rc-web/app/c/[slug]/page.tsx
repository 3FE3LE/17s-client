import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { AppBadge } from '@17suit/ui';
import { describeApiError } from '@17suit/i18n';
import { isSlotConflictErrorKey } from '@/lib/slot-conflict';
import { legacyQueryRedirect } from '@/lib/legacy-guest-query';
import { getServerT } from '@/lib/i18n-server';
import { GuestBookingForm } from '@/components/guest-booking-form';
import { asDepositPolicy } from '@/lib/deposit-policy';
import { fetchPublicVenue, fetchPublicVenueAvailability } from '@/lib/public-venue-api';
import {
  addDaysToDateKey,
  formatDuration,
  formatLongDate,
  formatMoneyMinor,
  formatSlotWhen,
  formatTime,
  safeTimeZone,
  sportLabel,
  formatPhoneDisplay,
  slotPriceRange,
} from '@/lib/seven-rc-format';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

type SlotStatus = 'AVAILABLE' | 'RESERVED' | 'BLOCKED' | 'PAST';

const SLOT_STATUS_VARIANT: Record<SlotStatus, 'success' | 'neutral' | 'warning'> = {
  AVAILABLE: 'success',
  RESERVED: 'neutral',
  BLOCKED: 'warning',
  PAST: 'neutral',
};

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    date?: string | string[];
    slot?: string | string[];
    conflict?: string | string[];
    conditions?: string | string[];
    // Spanish names from links sent before the English rename; redirected below.
    fecha?: string | string[];
    turno?: string | string[];
    conflicto?: string | string[];
    condiciones?: string | string[];
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const venue = await fetchPublicVenue(slug);
  const { t } = await getServerT('play');
  if (!venue) return { title: t('venuePage.notFound') };
  return {
    title: t('venuePage.metaTitle', { name: venue.name }),
    description: t('venuePage.metaDescription', { name: venue.name }),
  };
}

/** Keeps `date` inside [today, today + horizon]; anything else falls back to today. */
function resolveDate(raw: string | string[] | undefined, today: string, horizon: number): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !DATE_KEY.test(value)) return today;
  const max = addDaysToDateKey(today, horizon);
  if (value < today || value > max) return today;
  return value;
}

export default async function PublicVenuePage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const legacy = legacyQueryRedirect(slug, query);
  if (legacy) redirect(legacy);
  const { t, locale } = await getServerT('play');
  const venue = await fetchPublicVenue(slug);
  if (!venue) notFound();

  const { date: rawDate, slot, conflict, conditions } = query;
  const date = resolveDate(rawDate, venue.today, venue.bookingHorizonDays);
  const maxDate = addDaysToDateKey(venue.today, venue.bookingHorizonDays);
  const availability = await fetchPublicVenueAvailability(slug, date);
  if (!availability) notFound();

  const timeZone = safeTimeZone(venue.timezone);

  // `slot` = "<pitchId>|<startAt>". Honored only while that slot is still free on this date.
  const slotRaw = Array.isArray(slot) ? slot[0] : slot;
  const [slotPitchId, slotStartAt] = (slotRaw ?? '').split('|');
  const selectedPitch = availability.pitches.find((pitch) => pitch.pitchId === slotPitchId);
  const selectedSlot = selectedPitch?.slots.find(
    (candidate) => candidate.startAt === slotStartAt && candidate.status === 'AVAILABLE',
  );
  // Conditions resolve per pitch (pitch value ?? venue value); fall back to the venue's.
  const policyPitch = venue.pitches.find((pitch) => pitch.id === selectedPitch?.pitchId);
  const policy = {
    depositPercent: policyPitch?.depositPercent ?? venue.depositPercent,
    holdMinutes: policyPitch?.holdMinutes ?? venue.holdMinutes,
    cancellationWindowHours: policyPitch?.cancellationWindowHours ?? venue.cancellationWindowHours,
    lateCancelDeposit: asDepositPolicy(policyPitch?.lateCancelDeposit ?? venue.lateCancelDeposit),
    noShowDeposit: asDepositPolicy(policyPitch?.noShowDeposit ?? venue.noShowDeposit),
    conditionsText: policyPitch?.conditionsText ?? venue.conditionsText ?? null,
  };
  // A hold never outlives the start of the turn (server holdExpiry), and inside the
  // cancellation window the player can no longer cancel online.
  const minutesToStart = selectedSlot
    ? Math.max(Math.floor((Date.parse(selectedSlot.startAt) - Date.now()) / 60_000), 0)
    : 0;
  const cancelWindowPassed =
    selectedSlot !== undefined && minutesToStart < policy.cancellationWindowHours * 60;
  const conflictRaw = Array.isArray(conflict) ? conflict[0] : conflict;
  const conflictKey = isSlotConflictErrorKey(conflictRaw) ? conflictRaw : null;
  const hadConflict = conflictRaw === '1' || conflictKey !== null;
  const conditionsChanged = (Array.isArray(conditions) ? conditions[0] : conditions) === '1';

  return (
    <main className="mx-auto grid w-full max-w-[var(--container-content)] gap-xl px-lg py-xl">
      <header className="grid gap-xs">
        <h1 className="m-0 font-arvo text-2xl leading-[1.2] text-text">{venue.name}</h1>
        {venue.isDemo ? (
          <p className="m-0 flex flex-wrap items-center gap-xs text-sm leading-[18px] text-muted">
            <AppBadge variant="neutral">{t('venuePage.demoBadge')}</AppBadge>
            {t('venuePage.demoHint')}
          </p>
        ) : venue.trustLevel === 'new' ? (
          <p className="m-0 flex flex-wrap items-center gap-xs text-sm leading-[18px] text-muted">
            <AppBadge variant="neutral">{t('venuePage.trustNew')}</AppBadge>
            {t('venuePage.trustNewHint')}
          </p>
        ) : venue.trustLevel === 'identity_verified' || venue.trustLevel === 'verified' ? (
          <p className="m-0 flex flex-wrap items-center gap-xs text-sm leading-[18px] text-muted">
            <AppBadge variant="success">{t('venuePage.trustVerified')}</AppBadge>
            {t('venuePage.trustVerifiedHint')}
          </p>
        ) : null}
        {venue.address ? <p className="m-0 text-md text-muted">{venue.address}</p> : null}
        {venue.contactPhone ? (
          <p className="m-0 text-sm leading-[18px] text-muted">
            {t('venuePage.contact')}{' '}
            <a href={`tel:${venue.contactPhone}`} className="underline">
              {formatPhoneDisplay(venue.contactPhone)}
            </a>
          </p>
        ) : null}
      </header>

      {conditionsChanged ? (
        <p
          role="alert"
          className="m-0 rounded-[var(--radius-md)] border border-destructive/50 bg-feedback-error-soft px-3 py-2 text-sm leading-[18px] text-text"
        >
          {t('venuePage.conditionsChanged')}
        </p>
      ) : null}

      {hadConflict ? (
        <p
          role="alert"
          className="m-0 rounded-[var(--radius-md)] border border-destructive/50 bg-feedback-error-soft px-3 py-2 text-sm leading-[18px] text-text"
        >
          {conflictKey
            ? describeApiError({ errorKey: conflictKey }, locale)
            : t('venuePage.conflict')}
        </p>
      ) : null}

      <section aria-labelledby="canchas-titulo" className="grid gap-sm">
        <h2 id="canchas-titulo" className="m-0 font-arvo text-lg leading-[1.3] text-text">
          {t('venuePage.pitchesTitle')}
        </h2>
        {venue.pitches.length === 0 ? (
          <p className="m-0 text-sm leading-[18px] text-muted">{t('venuePage.noPitches')}</p>
        ) : (
          <ul className="m-0 grid list-none gap-sm p-0 sm:grid-cols-2">
            {venue.pitches.map((pitch) => {
              const range = slotPriceRange(
                availability.pitches.find((day) => day.pitchId === pitch.id)?.slots ?? [],
              );
              const money = (minor: number) => formatMoneyMinor(minor, venue.currency, locale);
              return (
                <li
                  key={pitch.id}
                  className="grid gap-xs rounded-[var(--radius-lg)] border border-border-default p-md"
                >
                  <p className="m-0 font-arvo text-md leading-[1.3] text-text">{pitch.name}</p>
                  <p className="m-0 text-sm leading-[18px] text-muted">
                    {t('venuePage.pitchMeta', {
                      sport: sportLabel(pitch.sportType, t),
                      duration: formatDuration(pitch.slotDurationMinutes),
                    })}
                  </p>
                  <p className="m-0 text-sm leading-[18px] text-text">
                    {range && range.min !== range.max
                      ? t('venuePage.priceRange', { min: money(range.min), max: money(range.max) })
                      : t('venuePage.perSlot', {
                          price: money(range?.min ?? pitch.basePriceMinor),
                        })}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="horarios-titulo" className="grid gap-md">
        <h2 id="horarios-titulo" className="m-0 font-arvo text-lg leading-[1.3] text-text">
          {t('venuePage.schedulesTitle')}
        </h2>
        <form method="get" className="flex flex-wrap items-end gap-sm">
          <div className="grid gap-xs">
            <label htmlFor="date" className="text-sm leading-[18px] text-text">
              {t('venuePage.dateLabel')}
            </label>
            <input
              id="date"
              name="date"
              type="date"
              defaultValue={date}
              min={venue.today}
              max={maxDate}
              required
              autoComplete="off"
              className="min-h-[44px] rounded-[var(--radius-md)] border border-border-default bg-background px-3 text-md text-text"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] rounded-[var(--radius-md)] border border-border-strong px-md text-md text-text"
          >
            {t('venuePage.viewTimes')}
          </button>
        </form>
        <p className="m-0 text-sm leading-[18px] text-muted">
          {t('venuePage.dateNote', {
            date: formatLongDate(date, locale),
            days: venue.bookingHorizonDays,
          })}
        </p>

        {availability.pitches.length === 0 ? (
          <p className="m-0 text-sm leading-[18px] text-muted">{t('venuePage.noPitchesToShow')}</p>
        ) : (
          availability.pitches.map((pitch) => {
            // Past turns cannot be booked; listing them pushed today's free ones off screen.
            const upcoming = pitch.slots.filter((slot) => slot.status !== 'PAST');
            const hidPast = upcoming.length < pitch.slots.length;
            return (
              <article key={pitch.pitchId} className="grid gap-sm">
                <h3 className="m-0 font-arvo text-md leading-[1.3] text-text">
                  {pitch.pitchName} · {sportLabel(pitch.sportType, t)}
                </h3>
                {upcoming.length === 0 ? (
                  <p className="m-0 text-sm leading-[18px] text-muted">
                    {hidPast ? t('venuePage.dayOver') : t('venuePage.noSlots')}
                  </p>
                ) : (
                  <>
                    {hidPast ? (
                      <p className="m-0 text-sm leading-[18px] text-muted">
                        {t('venuePage.pastHidden')}
                      </p>
                    ) : null}
                    <ul className="m-0 grid list-none gap-xs p-0">
                      {upcoming.map((slot) => {
                        const free = slot.status === 'AVAILABLE';
                        return (
                          <li
                            key={slot.startAt}
                            className="flex items-center justify-between gap-sm rounded-[var(--radius-md)] border border-border-default px-md py-sm"
                          >
                            <span className={free ? 'text-md text-text' : 'text-md text-muted'}>
                              <time dateTime={slot.startAt}>
                                {formatTime(slot.startAt, timeZone, locale)}
                              </time>
                              {' · '}
                              {formatMoneyMinor(slot.priceMinor, availability.currency, locale)}
                            </span>
                            {free ? (
                              <a
                                href={`?${new URLSearchParams({
                                  date,
                                  slot: `${pitch.pitchId}|${slot.startAt}`,
                                }).toString()}#book`}
                                aria-current={
                                  selectedSlot?.startAt === slot.startAt &&
                                  selectedPitch?.pitchId === pitch.pitchId
                                    ? 'true'
                                    : undefined
                                }
                                className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] border border-border-strong px-md text-sm font-bold text-text"
                              >
                                {t('venuePage.book')}
                                <span className="sr-only">
                                  {' '}
                                  {t('venuePage.bookSr', {
                                    pitch: pitch.pitchName,
                                    time: formatTime(slot.startAt, timeZone, locale),
                                  })}
                                </span>
                              </a>
                            ) : (
                              <AppBadge variant={SLOT_STATUS_VARIANT[slot.status]}>
                                {t(`venuePage.status.${slot.status}`)}
                              </AppBadge>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </article>
            );
          })
        )}
      </section>

      {selectedPitch && selectedSlot ? (
        <div id="book" className="scroll-mt-lg">
          <GuestBookingForm
            key={`${selectedPitch.pitchId}|${selectedSlot.startAt}`}
            slug={venue.slug}
            date={date}
            pitchId={selectedPitch.pitchId}
            startAt={selectedSlot.startAt}
            when={formatSlotWhen(selectedSlot.startAt, selectedSlot.endAt, timeZone, locale)}
            pitchName={selectedPitch.pitchName}
            priceLabel={formatMoneyMinor(selectedSlot.priceMinor, availability.currency, locale)}
            depositPercent={policy.depositPercent}
            depositLabel={formatMoneyMinor(
              Math.ceil((selectedSlot.priceMinor * policy.depositPercent) / 100),
              availability.currency,
              locale,
            )}
            holdMinutes={Math.min(policy.holdMinutes, minutesToStart)}
            cancelWindowPassed={cancelWindowPassed}
            policy={policy}
            policyVersion={venue.policyVersion}
          />
        </div>
      ) : null}
    </main>
  );
}
