'use client';

import { useTranslation } from '@17suit/i18n/react';
import { useRef, useState, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { cx } from '@17suit/ui';
import {
  asDepositPolicy,
  defaultLateCancelDecision,
  depositOutcomeLabel,
  depositPolicyLabel,
} from '@/lib/deposit-policy';
import { CustomerHistoryNote } from '@/components/customer-history-note';
import { PaymentForm } from '@/components/payment-form';
import { ChoiceChip, ConfirmDialog, HintedInput, SelectField } from '@/components/seven-rc-ui';
import { customerLabel, PAYABLE_STATUSES } from '@/lib/owner-reservation-view';
import { describeError } from '@/lib/seven-rc-errors';
import { formatMoneyMinor, formatSlotWhen } from '@/lib/seven-rc-format';
import {
  useCancelReservationSeriesMutation,
  useCheckInMutation,
  useCompleteReservationMutation,
  useConfirmVenueReservationMutation,
  useMarkNoShowMutation,
  useOwnerCancelReservationMutation,
  useRecordReservationPaymentMutation,
  useRejectVenueReservationMutation,
  type ReservationPaymentMethod,
  type VenueReservation,
} from '@/lib/owner-queries';
import { paymentKindOptions, paymentMethodOptions } from '@/lib/owner-payment';

export type OwnerActionKind =
  | 'confirm'
  | 'reject'
  | 'check_in'
  | 'complete'
  | 'no_show'
  | 'cancel'
  | 'cancel_series';
/** Where the caller announces the result; opaque to the hook, echoed back in callbacks. */
/** Where the outcome is announced: pending requests, today's agenda or the upcoming days. */
export type NoticeArea = 'pending' | 'agenda' | 'upcoming';

const ACTION_TONE: Record<OwnerActionKind, 'primary' | 'destructive'> = {
  confirm: 'primary',
  reject: 'destructive',
  check_in: 'primary',
  complete: 'primary',
  no_show: 'destructive',
  cancel: 'destructive',
  cancel_series: 'destructive',
};

export function holdExpired(reservation: VenueReservation, now: number): boolean {
  return Boolean(reservation.holdExpiresAt && new Date(reservation.holdExpiresAt).getTime() <= now);
}

export function owesDeposit(reservation: VenueReservation): boolean {
  return reservation.depositMinor > 0 && reservation.paidMinor < reservation.depositMinor;
}

/** The booked policy preselects the outcome; owner-decides leaves it empty so it is a conscious choice. */
function defaultNoShowOutcome(
  kind: OwnerActionKind,
  reservation: VenueReservation,
): '' | 'refunded' | 'retained' {
  if (kind !== 'no_show') return '';
  const policy = reservation.policySnapshot.noShowDeposit;
  return policy === 'refund' ? 'refunded' : policy === 'retain' ? 'retained' : '';
}

export interface ReservationActionsOptions {
  venueId: string | null;
  timeZone: string;
  now: number;
  /** Called after an action succeeded and its dialog closed. */
  onDone: (result: {
    kind: OwnerActionKind;
    reservation: VenueReservation;
    area: NoticeArea;
    message: string;
  }) => void;
  /** Called when an action failed, so the caller can refresh stale data. */
  onError?: () => void;
  /** Called after a payment was recorded and its dialog closed. */
  onPaymentRecorded: (result: {
    reservation: VenueReservation;
    area: NoticeArea;
    message: string;
    confirmed: boolean;
  }) => void;
}

/**
 * Confirm / reject / check-in / complete / no-show / cancel and payment dialogs for a
 * reservation, shared by every owner screen. The caller renders `dialogs` once and calls
 * `openAction` / `openPayment`; announcing the result and moving focus stays with the caller.
 */
export function useReservationActions({
  venueId,
  timeZone,
  now,
  onDone,
  onError,
  onPaymentRecorded,
}: ReservationActionsOptions) {
  const { t, i18n } = useTranslation('owner');
  const locale = i18n.language;
  const mutations = {
    confirm: useConfirmVenueReservationMutation(venueId),
    reject: useRejectVenueReservationMutation(venueId),
    check_in: useCheckInMutation(venueId),
    complete: useCompleteReservationMutation(venueId),
    no_show: useMarkNoShowMutation(venueId),
    cancel: useOwnerCancelReservationMutation(venueId),
    cancel_series: useCancelReservationSeriesMutation(venueId),
  } as const;

  const actionDialogRef = useRef<HTMLDialogElement | null>(null);
  const [action, setAction] = useState<{
    kind: OwnerActionKind;
    reservation: VenueReservation;
    area: NoticeArea;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Paid reservations: the server requires a refund decision before cancelling.
  const [refundDecision, setRefundDecision] = useState<'' | 'refund' | 'none_due'>('');
  const [refundMethod, setRefundMethod] = useState<ReservationPaymentMethod>('cash');
  const [refundNote, setRefundNote] = useState('');
  // Whose cancel it is: a late one counts against the player only when they asked.
  const [cancelRequester, setCancelRequester] = useState<'' | 'player' | 'venue'>('');
  // No-show on a paid reservation: what the owner did with the deposit.
  const [noShowOutcome, setNoShowOutcome] = useState<'' | 'refunded' | 'retained'>('');

  const paymentDialogRef = useRef<HTMLDialogElement | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<{
    reservation: VenueReservation;
    area: NoticeArea;
  } | null>(null);

  function openAction(kind: OwnerActionKind, reservation: VenueReservation, area: NoticeArea) {
    // Commit first, so the dialog is named and filled when it takes focus.
    flushSync(() => {
      setAction({ kind, reservation, area });
      setActionError(null);
      setCancelRequester('');
      setRefundDecision('');
      setRefundNote('');
      setNoShowOutcome(defaultNoShowOutcome(kind, reservation));
    });
    actionDialogRef.current?.showModal();
  }

  function openPayment(reservation: VenueReservation, area: NoticeArea) {
    flushSync(() => setPaymentTarget({ reservation, area }));
    paymentDialogRef.current?.showModal();
  }

  function chooseRequester(requester: 'player' | 'venue') {
    setCancelRequester(requester);
    if (!action) return;
    // The late-cancel policy only applies when the player asked; the venue's own cancel
    // leaves the decision to the owner (the server never keeps a deposit on its own then).
    const lateDecision =
      requester === 'player' ? defaultLateCancelDecision(action.reservation, now) : '';
    setRefundDecision(lateDecision);
    setRefundNote(lateDecision === 'none_due' ? t('page.cancel.lateRetainedNote') : '');
  }

  async function runAction() {
    if (!action) return;
    const { kind, reservation, area } = action;
    setActionError(null);
    try {
      if (kind === 'cancel_series') {
        if (!reservation.seriesId) throw new Error(t('page.noSeries'));
        await mutations.cancel_series.mutateAsync(reservation.seriesId);
      } else if (kind === 'cancel') {
        const paid = reservation.paidMinor > 0;
        if (!cancelRequester) {
          setActionError(t('page.cancel.requesterRequired'));
          return;
        }
        if (paid && !refundDecision) {
          setActionError(t('page.cancel.decisionRequired'));
          return;
        }
        if (paid && refundDecision === 'none_due' && !refundNote.trim()) {
          setActionError(t('page.cancel.noteRequired'));
          return;
        }
        await mutations.cancel.mutateAsync({
          reservationId: reservation.id,
          input: {
            requestedBy: cancelRequester,
            ...(paid
              ? refundDecision === 'refund'
                ? { refundDecision, method: refundMethod }
                : { refundDecision: 'none_due' as const, note: refundNote.trim() }
              : {}),
          },
        });
      } else if (kind === 'no_show') {
        const paid = reservation.paidMinor > 0;
        if (paid && !noShowOutcome) {
          setActionError(t('page.noShow.outcomeRequired'));
          return;
        }
        await mutations.no_show.mutateAsync({
          reservationId: reservation.id,
          ...(paid ? { input: { depositOutcome: noShowOutcome as 'refunded' | 'retained' } } : {}),
        });
      } else {
        await mutations[kind].mutateAsync(reservation.id);
      }
      // Close first: the dialog returns focus to its opener, which the caller may then move.
      actionDialogRef.current?.close();
      onDone({
        kind,
        reservation,
        area,
        message: t(`page.actions.${kind}.done`, { name: customerLabel(reservation, t) }),
      });
    } catch (error) {
      setActionError(describeError(error, t(`page.actions.${kind}.fallback`)));
      onError?.();
    }
  }

  const currentAction = action
    ? {
        title: t(`page.actions.${action.kind}.title`),
        confirmLabel: t(`page.actions.${action.kind}.confirm`),
        pendingLabel: t(`page.actions.${action.kind}.pending`),
        dismissLabel: t(`page.actions.${action.kind}.dismiss`),
        tone: ACTION_TONE[action.kind],
        body: t(`page.actions.${action.kind}.body`),
      }
    : null;

  const dialogs: ReactNode = (
    <>
      <ConfirmDialog
        dialogRef={actionDialogRef}
        title={currentAction?.title ?? ''}
        confirmLabel={currentAction?.confirmLabel ?? ''}
        pendingLabel={currentAction?.pendingLabel ?? ''}
        dismissLabel={currentAction?.dismissLabel ?? t('page.back')}
        tone={currentAction?.tone ?? 'destructive'}
        isPending={action ? mutations[action.kind].isPending : false}
        error={actionError}
        onConfirm={() => void runAction()}
        onClosed={() => {
          setAction(null);
          setActionError(null);
        }}
      >
        {action && currentAction ? (
          <>
            <p className="m-0 text-text first-letter:uppercase">
              {customerLabel(action.reservation, t)} · {action.reservation.pitch.name} ·{' '}
              {formatSlotWhen(
                action.reservation.startAt,
                action.reservation.endAt,
                timeZone,
                locale,
              )}
            </p>
            <p className="m-0">{currentAction.body}</p>
            {action.kind === 'confirm' || action.kind === 'no_show' || action.kind === 'cancel' ? (
              <CustomerHistoryNote venueId={venueId} phone={action.reservation.customerPhone} />
            ) : null}
            {action.kind === 'no_show' && action.reservation.paidMinor > 0 ? (
              <div className="grid gap-sm">
                <p className="m-0 text-text">
                  {t('page.noShow.paidNotice', {
                    amount: formatMoneyMinor(
                      action.reservation.paidMinor,
                      action.reservation.currency,
                      locale,
                    ),
                  })}
                </p>
                <SelectField
                  label={t('page.noShow.deposit')}
                  name="noShowOutcome"
                  value={noShowOutcome}
                  onChangeValue={(value) =>
                    setNoShowOutcome(value === 'refunded' || value === 'retained' ? value : '')
                  }
                  options={[
                    { value: '', label: t('page.chooseOption') },
                    { value: 'retained', label: depositOutcomeLabel('retained', t) },
                    { value: 'refunded', label: depositOutcomeLabel('refunded', t) },
                  ]}
                  hint={t('page.noShow.policyHint', {
                    policy: depositPolicyLabel(
                      asDepositPolicy(action.reservation.policySnapshot.noShowDeposit),
                      t,
                    ).toLowerCase(),
                  })}
                />
              </div>
            ) : null}
            {action.kind === 'reject' && action.reservation.paidMinor > 0 ? (
              <p className="m-0 text-text">
                {t('page.reject.paidNotice', {
                  amount: formatMoneyMinor(
                    action.reservation.paidMinor,
                    action.reservation.currency,
                    locale,
                  ),
                })}
              </p>
            ) : null}
            {action.kind === 'cancel' ? (
              <fieldset className="m-0 grid gap-xs border-0 p-0">
                <legend className="mb-xs p-0 font-bold text-text">
                  {t('page.cancel.requester')}
                </legend>
                <ChoiceChip
                  name="cancelRequester"
                  value="player"
                  checked={cancelRequester === 'player'}
                  onSelect={() => chooseRequester('player')}
                >
                  <span className="font-bold">{t('page.cancel.byPlayer')}</span>
                  <span className="text-sm leading-[18px] text-muted">
                    {t('page.cancel.byPlayerHint')}
                  </span>
                </ChoiceChip>
                <ChoiceChip
                  name="cancelRequester"
                  value="venue"
                  checked={cancelRequester === 'venue'}
                  onSelect={() => chooseRequester('venue')}
                >
                  <span className="font-bold">{t('page.cancel.byVenue')}</span>
                  <span className="text-sm leading-[18px] text-muted">
                    {t('page.cancel.byVenueHint')}
                  </span>
                </ChoiceChip>
              </fieldset>
            ) : null}
            {action.kind === 'cancel' && action.reservation.paidMinor > 0 && cancelRequester ? (
              <div className="grid gap-sm">
                <p className="m-0 text-text">
                  {t('page.cancel.paidNotice', {
                    amount: formatMoneyMinor(
                      action.reservation.paidMinor,
                      action.reservation.currency,
                      locale,
                    ),
                  })}
                </p>
                <SelectField
                  label={t('page.cancel.paidMoney')}
                  name="refundDecision"
                  value={refundDecision}
                  onChangeValue={(value) => setRefundDecision(value as '' | 'refund' | 'none_due')}
                  options={[
                    { value: '', label: t('page.chooseOption') },
                    { value: 'refund', label: t('page.cancel.refundAll') },
                    { value: 'none_due', label: t('page.cancel.noneDue') },
                  ]}
                />
                {refundDecision === 'refund' ? (
                  <SelectField
                    label={t('page.cancel.refundMethod')}
                    name="refundMethod"
                    value={refundMethod}
                    onChangeValue={(value) => setRefundMethod(value as ReservationPaymentMethod)}
                    options={paymentMethodOptions(t)}
                  />
                ) : null}
                {refundDecision === 'none_due' ? (
                  <HintedInput
                    name="refundNote"
                    label={t('page.cancel.reason')}
                    autoComplete="off"
                    required
                    maxLength={300}
                    value={refundNote}
                    onChangeText={setRefundNote}
                    hint={t('page.cancel.reasonHint')}
                  />
                ) : null}
              </div>
            ) : null}
            {action.kind === 'confirm' &&
            owesDeposit(action.reservation) &&
            !holdExpired(action.reservation, now) ? (
              <p className="m-0 text-text">
                {t('page.confirm.depositPending', {
                  amount: formatMoneyMinor(
                    action.reservation.depositMinor,
                    action.reservation.currency,
                    locale,
                  ),
                })}
              </p>
            ) : null}
          </>
        ) : null}
      </ConfirmDialog>

      <PaymentDialog
        dialogRef={paymentDialogRef}
        venueId={venueId}
        reservation={paymentTarget?.reservation ?? null}
        timeZone={timeZone}
        onRecorded={(message, reservation, confirmed) =>
          onPaymentRecorded({
            reservation,
            area: paymentTarget?.area ?? 'agenda',
            message,
            confirmed,
          })
        }
        onClosed={() => setPaymentTarget(null)}
      />
    </>
  );

  return { openAction, openPayment, dialogs };
}

function PaymentDialog({
  dialogRef,
  venueId,
  reservation,
  timeZone,
  onRecorded,
  onClosed,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  venueId: string | null;
  reservation: VenueReservation | null;
  timeZone: string;
  onRecorded: (message: string, reservation: VenueReservation, confirmed: boolean) => void;
  onClosed: () => void;
}) {
  const { t, i18n } = useTranslation('owner');
  const locale = i18n.language;
  const mutation = useRecordReservationPaymentMutation(venueId);
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="pago-title"
      onCancel={(event) => {
        if (mutation.isPending) event.preventDefault();
      }}
      onClose={onClosed}
      className="m-auto w-[min(92vw,480px)] rounded-[var(--radius-lg)] border border-border-strong bg-surface p-lg text-text shadow-panel-strong backdrop:bg-brand-dark/50"
    >
      {reservation ? (
        <PaymentForm
          key={reservation.id}
          reservation={reservation}
          timeZone={timeZone}
          isPending={mutation.isPending}
          onCancel={() => dialogRef.current?.close()}
          onSubmit={async (input) => {
            const updated = await mutation.mutateAsync({ reservationId: reservation.id, input });
            const confirmed =
              reservation.status === 'pending_confirmation' && updated.status === 'confirmed';
            const amount = formatMoneyMinor(input.amountMinor, reservation.currency, locale);
            const kindLabel =
              paymentKindOptions(t).find((option) => option.value === input.kind)?.label ??
              t('page.payment.fallbackKind');
            dialogRef.current?.close();
            onRecorded(
              confirmed
                ? t('page.payment.recordedConfirmed', {
                    kind: kindLabel.toLowerCase(),
                    amount,
                    name: customerLabel(reservation, t),
                  })
                : t('page.payment.recorded', {
                    kind: kindLabel.toLowerCase(),
                    amount,
                    name: customerLabel(reservation, t),
                  }),
              reservation,
              confirmed,
            );
          }}
        />
      ) : null}
    </dialog>
  );
}

/**
 * Overflow menu built on a native <details> disclosure: the summary is the toggle
 * (announced as expanded/collapsed), the items are plain buttons in tab order.
 * Only actions the server accepts for the row's current state are listed.
 */
export function RowActions({
  reservation,
  now,
  onAction,
  onPayment,
}: {
  reservation: VenueReservation;
  now: number;
  onAction: (kind: OwnerActionKind) => void;
  onPayment: () => void;
}) {
  const { t } = useTranslation('owner');
  const started = new Date(reservation.startAt).getTime() <= now;
  const ended = new Date(reservation.endAt).getTime() <= now;
  const status = reservation.status;
  const items: Array<{ key: string; label: string; run: () => void; destructive?: boolean }> = [];
  if (PAYABLE_STATUSES.has(status)) {
    items.push({ key: 'pay', label: t('page.rowActions.pay'), run: onPayment });
  } else if (reservation.paidMinor > 0) {
    items.push({ key: 'refund', label: t('page.rowActions.refund'), run: onPayment });
  }
  if (status === 'confirmed' && !reservation.checkedInAt && !ended) {
    items.push({
      key: 'check_in',
      label: t('page.rowActions.checkIn'),
      run: () => onAction('check_in'),
    });
  }
  if (status === 'confirmed' && started) {
    items.push({
      key: 'complete',
      label: t('page.rowActions.complete'),
      run: () => onAction('complete'),
    });
    items.push({
      key: 'no_show',
      label: t('page.rowActions.noShow'),
      run: () => onAction('no_show'),
      destructive: true,
    });
  }
  if (status === 'pending_confirmation' || status === 'confirmed') {
    items.push({
      key: 'cancel',
      label: t('page.rowActions.cancel'),
      run: () => onAction('cancel'),
      destructive: true,
    });
    if (reservation.seriesId) {
      items.push({
        key: 'cancel_series',
        label: t('page.rowActions.cancelSeries'),
        run: () => onAction('cancel_series'),
        destructive: true,
      });
    }
  }
  if (items.length === 0) return null;

  function choose(event: MouseEvent<HTMLButtonElement>, run: () => void) {
    const menu = event.currentTarget.closest('details');
    if (menu) {
      menu.open = false;
      // The dialog returns focus to whatever had it; the item itself is hidden by then.
      menu.querySelector('summary')?.focus();
    }
    run();
  }

  return (
    <details
      name="acciones-reserva"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }}
      className="group relative justify-self-start sm:justify-self-end"
    >
      <summary
        aria-label={t('page.rowActions.label', { name: customerLabel(reservation, t) })}
        className="flex min-h-11 cursor-pointer list-none items-center gap-xs rounded-[var(--radius-md)] border border-border-strong px-3 text-sm font-bold text-text hover:border-action-primary [&::-webkit-details-marker]:hidden"
      >
        {t('page.rowActions.title')}
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-transform group-open:rotate-180 motion-reduce:transition-none"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </summary>
      <ul className="absolute right-0 z-10 m-0 mt-xs grid min-w-[208px] list-none gap-[2px] rounded-[var(--radius-md)] border border-border-strong bg-surface p-xs shadow-panel-strong max-sm:left-0 max-sm:right-auto">
        {items.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={(event) => choose(event, item.run)}
              className={cx(
                'flex min-h-11 w-full cursor-pointer items-center rounded-[var(--radius-sm)] border-0 bg-transparent px-3 text-left text-md hover:bg-action-primary-soft',
                item.destructive ? 'text-destructive' : 'text-text',
              )}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
