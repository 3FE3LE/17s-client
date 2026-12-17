'use client';

import { useTranslation } from '@17suit/i18n/react';
import { policySummaryLines, type PolicySummaryInput } from '@/lib/deposit-policy';

type PlayT = ReturnType<typeof useTranslation<'play'>>['t'];

function holdText(minutes: number, t: PlayT): string {
  if (minutes < 60) return t('guestForm.minutes', { minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const base = t('guestForm.hours', { count: hours });
  return rest === 0 ? base : t('guestForm.hoursAndMinutes', { base, rest });
}

/**
 * What the player agrees to before booking: the hold for the deposit (or instant
 * confirmation), the cancellation and no-show terms, and, inside the window, that
 * online cancellation is already closed. Shared by the guest form and /play.
 */
export function BookingTerms({
  needsDeposit,
  holdMinutes,
  policy,
  cancelWindowPassed,
  showAccept = true,
}: {
  needsDeposit: boolean;
  holdMinutes: number;
  policy: PolicySummaryInput;
  cancelWindowPassed: boolean;
  showAccept?: boolean;
}) {
  const { t } = useTranslation('play');
  return (
    <>
      <p className="m-0 text-sm leading-[18px] text-muted">
        {needsDeposit
          ? t('guestForm.holdNote', { hold: holdText(holdMinutes, t) })
          : t('guestForm.instant')}
      </p>
      <section
        aria-labelledby="condiciones-titulo"
        className="grid gap-xs rounded-[var(--radius-md)] border border-border-default p-sm"
      >
        <h3 id="condiciones-titulo" className="m-0 text-sm font-bold leading-[18px] text-text">
          {t('guestForm.conditionsTitle')}
        </h3>
        {cancelWindowPassed ? (
          <p className="m-0 text-sm font-bold leading-[18px] text-text">
            {t('guestForm.lateBooking')}
          </p>
        ) : null}
        <ul className="m-0 grid list-disc gap-[2px] pl-md text-sm leading-[18px] text-muted">
          {policySummaryLines(policy, t)
            .slice(cancelWindowPassed ? 1 : 0)
            .map((line) => (
              <li key={line}>{line}</li>
            ))}
        </ul>
        {policy.conditionsText?.trim() ? (
          <p className="m-0 whitespace-pre-line text-sm leading-[18px] text-text">
            {policy.conditionsText.trim()}
          </p>
        ) : null}
        {showAccept ? (
          <p className="m-0 text-sm leading-[18px] text-muted">{t('guestForm.accept')}</p>
        ) : null}
      </section>
    </>
  );
}
