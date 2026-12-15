'use client';

import { applyServerFieldErrors } from '@17suit/core';
import { zodResolver } from '@hookform/resolvers/zod';
import { AppButton } from '@17suit/ui';
import { useTranslation } from '@17suit/i18n/react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  HintedInput,
  InlineError,
  InlineStatus,
  ListSkeleton,
  SelectField,
} from '@/components/seven-rc-ui';
import {
  useCancelVenuePayeeChangeMutation,
  useScheduleVenuePayeeMutation,
  useVenuePayeesQuery,
  type OwnerVenue,
  type PayeeMethod,
  type VenuePayee,
} from '@/lib/owner-queries';
import { intlLocale, safeTimeZone } from '@/lib/seven-rc-format';
import { describeError } from '@/lib/seven-rc-errors';

export const PAYEE_METHODS: readonly PayeeMethod[] = [
  'bre_b',
  'nequi',
  'daviplata',
  'bank_transfer',
];

/** Mirrors SchedulePayeeDto: 3-120 characters with at least one letter or digit. */
const payeeText = z
  .string()
  .trim()
  .min(3, 'payee.errors.tooShort')
  .max(120, 'payee.errors.tooLong')
  .regex(/[\p{L}\p{N}]/u, 'payee.errors.tooShort');

export const payeeSchema = z.object({
  method: z.enum(['bre_b', 'nequi', 'daviplata', 'bank_transfer']),
  key: payeeText,
  holderName: payeeText,
});

type PayeeValues = z.infer<typeof payeeSchema>;

const SERVER_FIELD_MAP = {
  method: 'method',
  key: 'key',
  holderName: 'holderName',
} as const;

function formatWhen(instant: string | Date, timeZone: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: safeTimeZone(timeZone),
  }).format(new Date(instant));
}

function PayeeSummary({ payee }: { payee: VenuePayee }) {
  const { t } = useTranslation('venue');
  return (
    <dl className="m-0 grid gap-xs text-sm leading-[18px] text-text sm:grid-cols-[max-content_1fr] sm:gap-x-md">
      <dt className="text-muted">{t('payee.method')}</dt>
      <dd className="m-0">{t(`payee.methods.${payee.method}`)}</dd>
      <dt className="text-muted">{t('payee.key')}</dt>
      <dd className="m-0 break-all">{payee.key}</dd>
      <dt className="text-muted">{t('payee.holderName')}</dt>
      <dd className="m-0">{payee.holderName}</dd>
    </dl>
  );
}

/**
 * Where players send the deposit. A change waits 48 h before players see it,
 * and the owner gets a push and an email, so a stolen account cannot divert
 * payments unnoticed.
 */
export function VenuePayeeForm({
  venue,
}: {
  venue: Pick<OwnerVenue, 'id' | 'timezone' | 'trustLevel'>;
}) {
  const { t, i18n } = useTranslation('venue');
  const payees = useVenuePayeesQuery(venue.id);
  const schedule = useScheduleVenuePayeeMutation(venue.id);
  const cancel = useCancelVenuePayeeChangeMutation(venue.id);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { control, handleSubmit, setError, reset, formState } = useForm<PayeeValues>({
    resolver: zodResolver(payeeSchema),
    defaultValues: { method: 'bre_b', key: '', holderName: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setNotice(null);
    try {
      const saved = await schedule.mutateAsync(values);
      reset({ method: values.method, key: '', holderName: '' });
      setNotice(
        saved.pending
          ? t('payee.scheduled', {
              when: formatWhen(saved.pending.effectiveAt, venue.timezone, i18n.language),
            })
          : t('payee.saved'),
      );
    } catch (caught) {
      if (!applyServerFieldErrors(caught, setError, SERVER_FIELD_MAP)) {
        setFormError(describeError(caught, t('payee.saveFailed'), i18n.language as 'es' | 'en'));
      }
    }
  });

  const onCancel = async () => {
    setFormError(null);
    setNotice(null);
    try {
      await cancel.mutateAsync();
      setNotice(t('payee.cancelled'));
    } catch (caught) {
      setFormError(describeError(caught, t('payee.cancelFailed'), i18n.language as 'es' | 'en'));
    }
  };

  const active = payees.data?.active ?? null;
  const pending = payees.data?.pending ?? null;
  const saving = schedule.isPending || formState.isSubmitting;

  return (
    <section aria-labelledby="payee-title" className="grid gap-md">
      <div className="grid gap-xs">
        <h3 id="payee-title" className="m-0 font-arvo text-md text-text">
          {t('payee.title')}
        </h3>
        <p className="m-0 max-w-[var(--container-measure)] text-sm leading-[18px] text-muted">
          {t('payee.intro')}
        </p>
      </div>

      {payees.isPending ? (
        <ListSkeleton rows={2} label={t('payee.loading')} />
      ) : payees.isError ? (
        <InlineError message={describeError(payees.error, t('payee.loadFailed'))} />
      ) : (
        <div className="grid gap-md md:grid-cols-2">
          <div className="grid content-start gap-xs">
            <h4 className="m-0 text-sm font-semibold text-text">{t('payee.activeTitle')}</h4>
            {active ? (
              <PayeeSummary payee={active} />
            ) : (
              <p className="m-0 text-sm leading-[18px] text-muted">{t('payee.none')}</p>
            )}
          </div>
          {pending ? (
            <div className="grid content-start gap-xs rounded-[var(--radius-md)] border border-border bg-feedback-warning-soft p-sm">
              <h4 className="m-0 text-sm font-semibold text-text">
                {t('payee.pendingTitle', {
                  when: formatWhen(pending.effectiveAt, venue.timezone, i18n.language),
                })}
              </h4>
              <PayeeSummary payee={pending} />
              <div className="sm:max-w-[240px]">
                <AppButton
                  variant="neutral"
                  fullWidth={false}
                  disabled={cancel.isPending}
                  onPress={() => void onCancel()}
                >
                  {cancel.isPending ? t('payee.cancelling') : t('payee.cancel')}
                </AppButton>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <form
        onSubmit={(event) => void onSubmit(event)}
        aria-labelledby="payee-form-title"
        noValidate
        className="grid gap-md"
      >
        <h4 id="payee-form-title" className="m-0 text-sm font-semibold text-text">
          {active || pending ? t('payee.changeTitle') : t('payee.addTitle')}
        </h4>
        <div className="grid gap-md md:grid-cols-3">
          <Controller
            control={control}
            name="method"
            render={({ field }) => (
              <SelectField
                label={t('payee.method')}
                name="method"
                value={field.value}
                onChangeValue={field.onChange}
                options={PAYEE_METHODS.map((method) => ({
                  value: method,
                  label: t(`payee.methods.${method}`),
                }))}
              />
            )}
          />
          <Controller
            control={control}
            name="key"
            render={({ field, fieldState }) => (
              <HintedInput
                type="text"
                name="key"
                label={t('payee.key')}
                autoComplete="off"
                spellCheck={false}
                maxLength={120}
                placeholder={t('payee.keyPlaceholder')}
                errorMessage={fieldState.error?.message ? t(fieldState.error.message) : null}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                hint={t('payee.keyHint')}
              />
            )}
          />
          <Controller
            control={control}
            name="holderName"
            render={({ field, fieldState }) => (
              <HintedInput
                type="text"
                name="holderName"
                label={t('payee.holderName')}
                autoComplete="name"
                maxLength={120}
                errorMessage={fieldState.error?.message ? t(fieldState.error.message) : null}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                hint={t('payee.holderHint')}
              />
            )}
          />
        </div>
        <p className="m-0 max-w-[var(--container-measure)] text-sm leading-[18px] text-muted">
          {/* Server firstPayeeAppliesNow: a new venue's first payee skips the wait. */}
          {venue.trustLevel === 'new' && !active ? t('payee.firstNotice') : t('payee.waitNotice')}
        </p>
        <div className="grid gap-sm sm:max-w-[280px]">
          <AppButton type="submit" disabled={saving}>
            {saving ? t('common.saving') : t('payee.save')}
          </AppButton>
        </div>
        <InlineError message={formError} />
        <InlineStatus message={notice} />
      </form>
    </section>
  );
}
