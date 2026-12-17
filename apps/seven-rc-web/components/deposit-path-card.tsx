'use client';

import { CheckCircle2, cx } from '@17suit/ui';
import { useTranslation } from '@17suit/i18n/react';
import type { ReactNode } from 'react';
import { OwnerVerificationCard } from '@/components/owner-verification-card';
import { useMyIdentityQuery, useVenuePayeesQuery, type OwnerVenue } from '@/lib/owner-queries';
import { intlLocale, safeTimeZone } from '@/lib/seven-rc-format';
import { venueTakesDeposits, type VenueTrustLevel } from '@/lib/venue-trust';

type StepState = 'done' | 'waiting' | 'todo';

export interface DepositPathState {
  identity: StepState;
  payee: StepState;
  /** Active payee exists but its holder is not the verified owner. */
  holderMismatch: boolean;
  deposits: StepState;
}

/**
 * Where the owner stands on the way to deposits (trust B.6): identity verified,
 * payee active in their name (after the 48 h wait), venue at identity_verified.
 * Pure, so the rules are testable without rendering.
 */
export function depositPathState(input: {
  trustLevel: VenueTrustLevel;
  identityVerified: boolean;
  identityPending: boolean;
  hasActivePayee: boolean;
  hasPendingPayee: boolean;
}): DepositPathState {
  const deposits: StepState = venueTakesDeposits(input.trustLevel) ? 'done' : 'todo';
  const identity: StepState = input.identityVerified
    ? 'done'
    : input.identityPending
      ? 'waiting'
      : 'todo';
  const holderMismatch =
    input.identityVerified && input.hasActivePayee && deposits !== 'done' && !input.hasPendingPayee;
  const payee: StepState =
    input.hasActivePayee && !holderMismatch ? 'done' : input.hasPendingPayee ? 'waiting' : 'todo';
  return { identity, payee, holderMismatch, deposits };
}

function StepIcon({ state }: { state: StepState }) {
  if (state === 'done') return <CheckCircle2 size={18} aria-hidden className="text-success" />;
  return (
    <span
      aria-hidden
      className={cx(
        'block h-[18px] w-[18px] rounded-full border-2',
        state === 'waiting' ? 'border-dashed border-feedback-warning' : 'border-border-strong',
      )}
    />
  );
}

function Step({
  state,
  title,
  detail,
  action,
  children,
}: {
  state: StepState;
  title: string;
  detail: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation('venue');
  return (
    <li className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-start gap-sm border-t border-border-default py-sm first:border-t-0 first:pt-0">
      <span className="pt-[2px]">
        <StepIcon state={state} />
      </span>
      <div className="grid min-w-0 gap-[2px]">
        <p
          className={cx(
            'm-0 font-bold leading-[1.3]',
            state === 'done' ? 'text-muted' : 'text-text',
          )}
        >
          {title}
          <span className="sr-only"> {t(`depositPath.state.${state}`)}</span>
        </p>
        <p className="m-0 text-sm leading-[18px] text-muted">{detail}</p>
        {children ? <div className="pt-sm">{children}</div> : null}
      </div>
      {action ?? null}
    </li>
  );
}

/**
 * "Cobrar anticipo": an optional path, so it stays out of the required setup
 * checklist. Identity is per account; payee and trust are per venue.
 */
export function DepositPathCard({
  venue,
  onGo,
}: {
  venue: Pick<OwnerVenue, 'id' | 'name' | 'timezone' | 'trustLevel'>;
  onGo: (targetId: string) => void;
}) {
  const { t, i18n } = useTranslation('venue');
  const identity = useMyIdentityQuery();
  const payees = useVenuePayeesQuery(venue.id);
  if (venue.trustLevel === 'suspended' || identity.isPending || payees.isPending) return null;

  const latest = identity.data?.latest ?? null;
  const pendingPayee = payees.data?.pending ?? null;
  const state = depositPathState({
    trustLevel: venue.trustLevel,
    identityVerified: Boolean(identity.data?.verified),
    identityPending: latest?.status === 'pending',
    hasActivePayee: Boolean(payees.data?.active),
    hasPendingPayee: Boolean(pendingPayee),
  });

  const go = (target: string) => (
    <button
      type="button"
      className="min-h-11 cursor-pointer border-0 bg-transparent px-xs text-sm font-bold text-text underline underline-offset-4"
      onClick={() => onGo(target)}
    >
      {t('depositPath.go')}
    </button>
  );

  if (state.deposits === 'done') {
    return (
      <section
        aria-labelledby="deposit-path-title"
        className="flex flex-wrap items-center justify-between gap-sm rounded-[var(--radius-lg)] border border-border-default bg-background p-md"
      >
        <p id="deposit-path-title" className="m-0 flex items-center gap-sm text-sm text-text">
          <CheckCircle2 size={18} aria-hidden className="text-success" />
          {t('depositPath.ready', { venue: venue.name })}
        </p>
        {go('ajustes-title')}
      </section>
    );
  }

  const when = pendingPayee
    ? new Intl.DateTimeFormat(intlLocale(i18n.language), {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: safeTimeZone(venue.timezone),
      }).format(new Date(pendingPayee.effectiveAt))
    : '';

  return (
    <section
      aria-labelledby="deposit-path-title"
      className="grid gap-md rounded-[var(--radius-lg)] border border-border-default bg-background p-md"
    >
      <div className="grid gap-xs">
        <h2 id="deposit-path-title" className="m-0 font-arvo text-lg leading-[1.3] text-text">
          {t('depositPath.title')}
        </h2>
        <p className="m-0 max-w-[var(--container-measure)] text-sm leading-[18px] text-muted">
          {t('depositPath.intro')}
        </p>
      </div>
      <ol className="m-0 grid list-none gap-xs p-0">
        <Step
          state={state.identity}
          title={t('depositPath.identity.title')}
          detail={
            state.identity === 'done'
              ? t('depositPath.identity.done', { name: latest?.legalName ?? '' })
              : t('depositPath.identity.detail')
          }
        >
          {state.identity === 'done' ? null : <OwnerVerificationCard venue={venue} embedded />}
        </Step>
        <Step
          state={state.payee}
          title={t('depositPath.payee.title')}
          detail={
            state.holderMismatch
              ? t('depositPath.payee.mismatch')
              : state.payee === 'waiting'
                ? t('depositPath.payee.waiting', { when })
                : state.payee === 'done'
                  ? t('depositPath.payee.done')
                  : t('depositPath.payee.detail')
          }
          action={state.payee === 'done' ? null : go('payee-title')}
        />
        <Step
          state={state.deposits}
          title={t('depositPath.deposits.title')}
          detail={t('depositPath.deposits.detail')}
        />
      </ol>
    </section>
  );
}
