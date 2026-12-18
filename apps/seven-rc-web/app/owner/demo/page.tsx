'use client';

import { useTranslation } from '@17suit/i18n/react';
import { AppBadge, AppFrame, buttonRecipe, cx } from '@17suit/ui';
import Link from 'next/link';
import { useState } from 'react';
import { InlineError, ListSkeleton } from '@/components/seven-rc-ui';
import { describeError } from '@/lib/seven-rc-errors';
import { useOwnerDemoQuery } from '@/lib/owner-queries';
import {
  addDaysToDateKey,
  dateKeyInTimeZone,
  formatDateKey,
  formatMoneyMinor,
  formatTimeRange,
  safeTimeZone,
  sportLabel,
} from '@/lib/seven-rc-format';

const DAYS = 7;

/**
 * Read-only sample panel: the 17Suit demo venue as an owner would see it, for an owner
 * who has no venue with pitches yet. Nothing here can be changed. Once the owner has a
 * pitch the server answers 404 and this page points them to their own panel.
 */
export default function OwnerDemoPage() {
  const { t, i18n } = useTranslation('owner');
  const locale = i18n.language;
  const demoQuery = useOwnerDemoQuery();
  const demo = demoQuery.data;
  const [day, setDay] = useState<string | null>(null);

  if (demo === null) {
    // The owner already has courts: the sample is gone, their own panel is the way.
    return (
      <AppFrame appName={t('demo.title')} subtitle={t('demo.subtitle')}>
        <p className="m-0 text-md leading-[1.5] text-text">
          {t('demo.gone')}{' '}
          <Link href="/owner" className="font-bold text-text underline underline-offset-4">
            {t('demo.goToPanel')}
          </Link>
        </p>
      </AppFrame>
    );
  }
  if (demoQuery.isPending) {
    return (
      <AppFrame appName={t('demo.title')} subtitle={t('demo.subtitle')}>
        <ListSkeleton label={t('demo.loading')} />
      </AppFrame>
    );
  }
  if (!demo) {
    return (
      <AppFrame appName={t('demo.title')} subtitle={t('demo.subtitle')}>
        <InlineError message={describeError(demoQuery.error, t('demo.loadError'))} />
      </AppFrame>
    );
  }

  const timeZone = safeTimeZone(demo.venue.timezone);
  const selected = day ?? demo.today;
  const days = Array.from({ length: DAYS }, (_, index) => addDaysToDateKey(demo.today, index));
  const ofDay = demo.reservations.filter(
    (reservation) => dateKeyInTimeZone(new Date(reservation.startAt), timeZone) === selected,
  );
  const income = ofDay.reduce((sum, reservation) => sum + reservation.priceMinor, 0);

  return (
    <AppFrame appName={t('demo.title')} subtitle={t('demo.subtitle')}>
      <section
        aria-labelledby="demo-intro"
        className="grid justify-items-start gap-sm rounded-[var(--radius-lg)] border border-border-strong bg-background p-md"
      >
        <AppBadge variant="neutral">{t('demo.badge')}</AppBadge>
        <h2 id="demo-intro" className="m-0 font-arvo text-lg leading-[1.3] text-text">
          {demo.venue.name}
        </h2>
        <p className="m-0 max-w-[var(--container-measure)] text-md leading-[1.5] text-muted">
          {t('demo.body')}
        </p>
        <div className="flex flex-wrap gap-sm">
          <Link
            href="/start"
            className={buttonRecipe({
              intent: 'primary',
              size: 'md',
              platform: 'web',
              fullWidth: false,
            })}
          >
            {t('demo.create')}
          </Link>
          <Link
            href={`/c/${encodeURIComponent(demo.venue.slug)}`}
            className={buttonRecipe({
              intent: 'secondary',
              size: 'md',
              platform: 'web',
              fullWidth: false,
            })}
          >
            {t('demo.publicPage')}
          </Link>
        </div>
      </section>

      <section aria-labelledby="demo-agenda" className="grid gap-md">
        <h2 id="demo-agenda" className="m-0 font-arvo text-lg leading-[1.3] text-text">
          {t('demo.agenda')}
        </h2>
        <div role="group" aria-label={t('demo.dayPicker')} className="flex flex-wrap gap-xs">
          {days.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === selected}
              onClick={() => setDay(key)}
              className={cx(
                'min-h-11 cursor-pointer rounded-[var(--radius-md)] border px-sm text-sm font-bold',
                key === selected
                  ? 'border-action-primary bg-action-primary-soft text-text'
                  : 'border-border-default bg-surface-panel text-text',
              )}
            >
              {key === demo.today
                ? t('demo.today')
                : formatDateKey(key, { weekday: 'short', day: 'numeric' }, locale)}
            </button>
          ))}
        </div>
        <p className="m-0 text-md leading-[1.5] text-text" aria-live="polite">
          {t('demo.summary', {
            count: ofDay.length,
            amount: formatMoneyMinor(income, demo.venue.currency, locale),
          })}
        </p>

        <ul className="m-0 grid list-none gap-sm p-0 sm:grid-cols-2">
          {demo.pitches.map((pitch) => {
            const bookings = ofDay.filter((reservation) => reservation.pitchId === pitch.id);
            return (
              <li key={pitch.id}>
                <article className="grid h-full content-start gap-xs rounded-[var(--radius-lg)] border border-border-default bg-surface-panel p-md">
                  <h3 className="m-0 text-md font-bold leading-[1.3] text-text">{pitch.name}</h3>
                  <p className="m-0 text-sm leading-[18px] text-muted">
                    {[
                      sportLabel(pitch.sportType, t),
                      t('demo.price', {
                        amount: formatMoneyMinor(pitch.basePriceMinor, demo.venue.currency, locale),
                      }),
                    ].join(' · ')}
                  </p>
                  {bookings.length === 0 ? (
                    <p className="m-0 text-sm leading-[18px] text-muted">{t('demo.free')}</p>
                  ) : (
                    <ul className="m-0 grid list-none gap-[2px] p-0">
                      {bookings.map((booking) => (
                        <li
                          key={booking.id}
                          className="flex flex-wrap justify-between gap-xs text-sm leading-[18px] text-text"
                        >
                          <span className="tabular-nums">
                            {formatTimeRange(booking.startAt, booking.endAt, timeZone, locale)}
                          </span>
                          <span className="text-muted">
                            {booking.customerName ?? t('demo.visitor')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      </section>
    </AppFrame>
  );
}
