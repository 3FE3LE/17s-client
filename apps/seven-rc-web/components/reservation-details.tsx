'use client';

import { useTranslation } from '@17suit/i18n/react';
import { AppBadge } from '@17suit/ui';
import { owesDeposit } from '@/components/reservation-actions';
import type { VenueReservation } from '@/lib/owner-queries';
import { customerLabel } from '@/lib/owner-reservation-view';
import {
  dateKeyInTimeZone,
  formatLongDate,
  formatMoneyMinor,
  formatPhoneDisplay,
  formatSlotWhen,
  formatTime,
  formatTimeRange,
  reservationStatus,
  type Translate,
} from '@/lib/seven-rc-format';

function holdLabel(
  holdExpiresAt: string,
  timeZone: string,
  now: number,
  t: Translate,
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

/** One agenda row's facts: who, status, when, hold, money, phone and note. */
export function ReservationDetails({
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
              {formatPhoneDisplay(phone)}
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
