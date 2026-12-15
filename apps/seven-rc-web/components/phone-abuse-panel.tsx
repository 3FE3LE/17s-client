'use client';

import { applyServerFieldErrors } from '@17suit/core';
import { useTranslation } from '@17suit/i18n/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AppBadge, AppButton } from '@17suit/ui';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  HintedInput,
  InlineError,
  InlineStatus,
  ListSkeleton,
  SectionHeader,
} from '@/components/seven-rc-ui';
import {
  useBlockedPhonesQuery,
  useBlockPhoneMutation,
  usePhoneFlagsQuery,
  useUnblockPhoneMutation,
  type OwnerVenue,
} from '@/lib/owner-queries';
import { E164_PATTERN, normalizePhone } from '@/lib/phone';
import { describeError } from '@/lib/seven-rc-errors';
import { formatSlotWhen, safeTimeZone, formatPhoneDisplay } from '@/lib/seven-rc-format';

const REASON_MAX = 200;
const SERVER_FIELD_MAP = { phone: 'phone', reason: 'reason' } as const;

function buildBlockSchema(countryCode: string) {
  return z
    .object({ phone: z.string(), reason: z.string().max(REASON_MAX, 'reasonTooLong') })
    .superRefine((values, issues) => {
      const phone = normalizePhone(values.phone, countryCode);
      if (!phone) {
        issues.addIssue({ code: 'custom', path: ['phone'], message: 'phoneRequired' });
      } else if (!E164_PATTERN.test(phone)) {
        issues.addIssue({ code: 'custom', path: ['phone'], message: 'phoneFormat' });
      }
    });
}
type BlockValues = z.infer<ReturnType<typeof buildBlockSchema>>;

/** Owner view of booking abuse: phones to watch and the blocked list. Nothing here is automatic. */
export function PhoneAbusePanel({ venue }: { venue: OwnerVenue }) {
  const { t, i18n } = useTranslation('owner');
  const flagsQuery = usePhoneFlagsQuery(venue.id);
  const blockedQuery = useBlockedPhonesQuery(venue.id);
  const block = useBlockPhoneMutation(venue.id);
  const unblock = useUnblockPhoneMutation(venue.id);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const timeZone = safeTimeZone(venue.timezone);
  const { control, handleSubmit, reset, setError, formState } = useForm<BlockValues>({
    resolver: zodResolver(buildBlockSchema(venue.countryCode)),
    defaultValues: { phone: '', reason: '' },
  });

  async function blockPhone(phone: string, reason?: string) {
    setFormError(null);
    setNotice(null);
    await block.mutateAsync({ phone, ...(reason ? { reason } : {}) });
    setNotice(t('abuse.form.saved'));
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      await blockPhone(
        normalizePhone(values.phone, venue.countryCode) ?? values.phone,
        values.reason.trim() || undefined,
      );
      reset();
    } catch (caught) {
      if (!applyServerFieldErrors(caught, setError, SERVER_FIELD_MAP)) {
        setFormError(describeError(caught, t('abuse.form.failed')));
      }
    }
  });

  async function onQuickBlock(phone: string) {
    try {
      await blockPhone(phone);
    } catch (caught) {
      setFormError(describeError(caught, t('abuse.form.failed')));
    }
  }

  async function onUnblock(id: string) {
    setFormError(null);
    setNotice(null);
    try {
      await unblock.mutateAsync(id);
      setNotice(t('abuse.form.unblocked'));
    } catch (caught) {
      setFormError(describeError(caught, t('abuse.form.failed')));
    }
  }

  const loadError = flagsQuery.error ?? blockedQuery.error;
  const flags = flagsQuery.data ?? [];
  const blocked = blockedQuery.data ?? [];
  const busy = block.isPending || unblock.isPending;

  return (
    <section aria-labelledby="abuso-title" className="grid gap-md">
      <SectionHeader id="abuso-title" title={t('abuse.title')} description={t('abuse.subtitle')} />
      {flagsQuery.isLoading || blockedQuery.isLoading ? (
        <ListSkeleton rows={2} label={t('abuse.title')} />
      ) : loadError ? (
        <div className="grid gap-sm">
          <InlineError message={describeError(loadError, t('abuse.loadError'))} />
          <AppButton
            variant="neutral"
            fullWidth={false}
            onPress={() => {
              void flagsQuery.refetch();
              void blockedQuery.refetch();
            }}
          >
            {t('abuse.retry')}
          </AppButton>
        </div>
      ) : (
        <>
          <div className="grid gap-sm">
            <h3 className="m-0 font-arvo text-md text-text">{t('abuse.flags.title')}</h3>
            {flags.length === 0 ? (
              <p role="status" className="m-0 text-sm leading-[18px] text-muted">
                {t('abuse.flags.empty')}
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-sm p-0">
                {flags.map((flag) => (
                  <li
                    key={flag.phone}
                    className="flex flex-wrap items-center gap-sm rounded-[var(--radius-lg)] border border-border-strong bg-background p-md text-sm leading-[18px] text-text"
                  >
                    <span className="font-bold">{formatPhoneDisplay(flag.phone)}</span>
                    <span>{t('abuse.flags.noShows', { count: flag.noShows })}</span>
                    <span>{t('abuse.flags.lateCancels', { count: flag.lateCancels })}</span>
                    {flag.lastNoShowAt ? (
                      <span className="text-muted">
                        {t('abuse.flags.lastNoShow')}{' '}
                        {formatSlotWhen(
                          flag.lastNoShowAt,
                          flag.lastNoShowAt,
                          timeZone,
                          i18n.language,
                        )}
                      </span>
                    ) : null}
                    {flag.blocked ? (
                      <AppBadge variant="warning">{t('abuse.flags.blocked')}</AppBadge>
                    ) : (
                      <AppButton
                        variant="neutral"
                        fullWidth={false}
                        disabled={busy}
                        aria-label={t('abuse.flags.blockLabel', { phone: flag.phone })}
                        onPress={() => void onQuickBlock(flag.phone)}
                      >
                        {t('abuse.flags.block')}
                      </AppButton>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid gap-sm">
            <h3 className="m-0 font-arvo text-md text-text">{t('abuse.blocked.title')}</h3>
            {blocked.length === 0 ? (
              <p role="status" className="m-0 text-sm leading-[18px] text-muted">
                {t('abuse.blocked.empty')}
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-sm p-0">
                {blocked.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center gap-sm rounded-[var(--radius-lg)] border border-border-strong bg-background p-md text-sm leading-[18px] text-text"
                  >
                    <span className="font-bold">{formatPhoneDisplay(item.phone)}</span>
                    {item.reason ? <span>{item.reason}</span> : null}
                    <span className="text-muted">
                      {t('abuse.blocked.since', {
                        date: new Date(item.createdAt).toLocaleDateString(i18n.language, {
                          timeZone,
                        }),
                      })}
                    </span>
                    <AppButton
                      variant="neutral"
                      fullWidth={false}
                      disabled={busy}
                      aria-label={t('abuse.blocked.unblockLabel', { phone: item.phone })}
                      onPress={() => void onUnblock(item.id)}
                    >
                      {t('abuse.blocked.unblock')}
                    </AppButton>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form
            onSubmit={(event) => void onSubmit(event)}
            noValidate
            aria-label={t('abuse.form.submit')}
            className="grid max-w-[var(--container-form)] gap-sm"
          >
            <Controller
              control={control}
              name="phone"
              render={({ field, fieldState }) => (
                <HintedInput
                  type="tel"
                  name="phone"
                  label={t('abuse.form.phone')}
                  autoComplete="tel"
                  inputMode="tel"
                  spellCheck={false}
                  errorMessage={
                    fieldState.error?.message
                      ? t(`abuse.form.errors.${fieldState.error.message}`, {
                          defaultValue: fieldState.error.message,
                        })
                      : null
                  }
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  hint={t('abuse.form.phoneHint')}
                />
              )}
            />
            <Controller
              control={control}
              name="reason"
              render={({ field, fieldState }) => (
                <HintedInput
                  type="text"
                  name="reason"
                  label={t('abuse.form.reason')}
                  autoComplete="off"
                  maxLength={REASON_MAX}
                  hint={t('abuse.form.reasonHint')}
                  errorMessage={
                    fieldState.error?.message
                      ? t(`abuse.form.errors.${fieldState.error.message}`, {
                          defaultValue: fieldState.error.message,
                        })
                      : null
                  }
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            <AppButton type="submit" fullWidth={false} disabled={busy || formState.isSubmitting}>
              {busy || formState.isSubmitting ? t('abuse.form.saving') : t('abuse.form.submit')}
            </AppButton>
          </form>
          <InlineError message={formError} />
          <InlineStatus message={notice} />
        </>
      )}
    </section>
  );
}
