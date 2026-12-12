import type { PublicPayee } from '@17suit/module-seven-reservations-club';
import type { Translate } from '@/lib/seven-rc-format';

/**
 * Where to send the deposit, with the Bre-B check: the player's bank shows
 * the holder name before the transfer, and a mismatch means "do not pay".
 * Renders on the server and the client (takes `t` from the caller, `play` namespace).
 */
export function PayeeBlock({ payee, t }: { payee: PublicPayee; t: Translate }) {
  return (
    <div className="grid gap-xs">
      <dl className="m-0 grid gap-xs text-md text-text sm:grid-cols-[max-content_1fr] sm:gap-x-md">
        <dt className="text-sm leading-[18px] text-muted">{t('payee.method')}</dt>
        <dd className="m-0">{t(`payee.methods.${payee.method}`)}</dd>
        <dt className="text-sm leading-[18px] text-muted">{t('payee.key')}</dt>
        <dd className="m-0 break-all font-semibold">{payee.key}</dd>
        <dt className="text-sm leading-[18px] text-muted">{t('payee.holderName')}</dt>
        <dd className="m-0">{payee.holderName}</dd>
      </dl>
      <p
        role="note"
        className="m-0 rounded-[var(--radius-md)] border border-border bg-feedback-warning-soft px-3 py-2 text-sm leading-[18px] text-text"
      >
        {t('payee.checkHolder', { holder: payee.holderName })}
      </p>
    </div>
  );
}
