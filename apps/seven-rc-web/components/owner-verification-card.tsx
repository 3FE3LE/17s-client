'use client';

import { applyServerFieldErrors } from '@17suit/core';
import { zodResolver } from '@hookform/resolvers/zod';
import { AppButton } from '@17suit/ui';
import { useTranslation } from '@17suit/i18n/react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { HintedInput, InlineError, InlineStatus, ListSkeleton } from '@/components/seven-rc-ui';
import {
  useCancelIdentityMutation,
  useMyIdentityQuery,
  useRequestIdentityMutation,
  type OwnerVenue,
} from '@/lib/owner-queries';
import { describeError } from '@/lib/seven-rc-errors';

/** Mirrors RequestIdentityVerificationDto. */
export const identityRequestSchema = z.object({
  legalName: z
    .string()
    .trim()
    .min(3, 'ownerIdentity.errors.nameInvalid')
    .max(120, 'ownerIdentity.errors.nameInvalid')
    .regex(/^[\p{L}][\p{L} .'-]*$/u, 'ownerIdentity.errors.nameInvalid'),
  contactPhone: z
    .string()
    .transform((value) => value.replace(/[\s()-]/g, ''))
    .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'ownerIdentity.errors.phoneInvalid')),
});

type IdentityValues = z.input<typeof identityRequestSchema>;

const SERVER_FIELD_MAP = { legalName: 'legalName', contactPhone: 'contactPhone' } as const;

/**
 * Account-level identity review (trust P0 item 4, light version). The owner
 * asks for a WhatsApp call; once an operator verifies them and the active
 * payee is in their name, the venue moves to `identity_verified`.
 */
export function OwnerVerificationCard({
  venue,
  embedded = false,
}: {
  venue: Pick<OwnerVenue, 'trustLevel'>;
  /** Inside the deposit path: the step already says what this is. */
  embedded?: boolean;
}) {
  const { t, i18n } = useTranslation('venue');
  const identity = useMyIdentityQuery();
  const request = useRequestIdentityMutation();
  const cancel = useCancelIdentityMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm<
    IdentityValues,
    unknown,
    z.output<typeof identityRequestSchema>
  >({
    resolver: zodResolver(identityRequestSchema),
    defaultValues: { legalName: '', contactPhone: '' },
  });
  const language = i18n.language as 'es' | 'en';

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setNotice(null);
    try {
      await request.mutateAsync(values);
    } catch (caught) {
      if (!applyServerFieldErrors(caught, setError, SERVER_FIELD_MAP)) {
        setFormError(describeError(caught, t('ownerIdentity.requestFailed'), language));
      }
    }
  });

  const onCancel = async () => {
    setFormError(null);
    try {
      await cancel.mutateAsync();
    } catch (caught) {
      setFormError(describeError(caught, t('ownerIdentity.cancelFailed'), language));
    }
  };

  const data = identity.data;
  const latest = data?.latest ?? null;
  const saving = request.isPending || formState.isSubmitting;

  let status: React.ReactNode = null;
  let showForm = false;
  if (data?.verified) {
    status = (
      <InlineStatus
        message={`${t('ownerIdentity.verified', { name: latest?.legalName ?? '' })} ${
          venue.trustLevel === 'new'
            ? t('ownerIdentity.verifiedHolderMismatch')
            : t('ownerIdentity.verifiedReady')
        }`}
      />
    );
  } else if (latest?.status === 'pending') {
    status = (
      <div className="grid gap-sm rounded-[var(--radius-md)] border border-border bg-feedback-warning-soft p-sm">
        <p className="m-0 text-sm leading-[18px] text-text">
          {t('ownerIdentity.pending', { name: latest.legalName, hours: data?.reviewHours ?? 24 })}
        </p>
        <div className="sm:max-w-[240px]">
          <AppButton
            variant="neutral"
            fullWidth={false}
            disabled={cancel.isPending}
            onPress={() => void onCancel()}
          >
            {cancel.isPending ? t('ownerIdentity.cancelling') : t('ownerIdentity.cancel')}
          </AppButton>
        </div>
      </div>
    );
  } else {
    showForm = true;
    if (latest?.status === 'rejected') {
      status = (
        <InlineError
          message={t('ownerIdentity.rejected', {
            reason: t(`ownerIdentity.reasons.${latest.rejectionReason ?? 'other'}`),
          })}
        />
      );
    }
  }

  return (
    <section aria-labelledby="owner-identity-title" className="grid gap-md">
      <div className={embedded ? 'sr-only' : 'grid gap-xs'}>
        <h3 id="owner-identity-title" className="m-0 font-arvo text-md text-text">
          {t('ownerIdentity.title')}
        </h3>
        <p className="m-0 max-w-[var(--container-measure)] text-sm leading-[18px] text-muted">
          {t('ownerIdentity.intro')}
        </p>
      </div>

      {identity.isPending ? (
        <ListSkeleton rows={1} label={t('ownerIdentity.loading')} />
      ) : identity.isError ? (
        <InlineError message={describeError(identity.error, t('ownerIdentity.loadFailed'))} />
      ) : (
        status
      )}

      {showForm && !identity.isPending && !identity.isError ? (
        <form
          onSubmit={(event) => void onSubmit(event)}
          aria-labelledby="owner-identity-title"
          noValidate
          className="grid gap-md"
        >
          <div className="grid gap-md md:grid-cols-2">
            <Controller
              control={control}
              name="legalName"
              render={({ field, fieldState }) => (
                <HintedInput
                  type="text"
                  name="legalName"
                  label={t('ownerIdentity.legalName')}
                  autoComplete="name"
                  maxLength={120}
                  errorMessage={fieldState.error?.message ? t(fieldState.error.message) : null}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  hint={t('ownerIdentity.legalNameHint')}
                />
              )}
            />
            <Controller
              control={control}
              name="contactPhone"
              render={({ field, fieldState }) => (
                <HintedInput
                  type="tel"
                  name="contactPhone"
                  label={t('ownerIdentity.phone')}
                  autoComplete="tel"
                  inputMode="tel"
                  spellCheck={false}
                  maxLength={20}
                  errorMessage={fieldState.error?.message ? t(fieldState.error.message) : null}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  hint={t('ownerIdentity.phoneHint')}
                />
              )}
            />
          </div>
          <div className="grid gap-sm sm:max-w-[280px]">
            <AppButton type="submit" disabled={saving}>
              {saving ? t('ownerIdentity.submitting') : t('ownerIdentity.submit')}
            </AppButton>
          </div>
          <InlineError message={formError} />
          <InlineStatus message={notice} />
        </form>
      ) : null}
    </section>
  );
}
