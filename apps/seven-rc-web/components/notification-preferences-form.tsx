'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AppButton } from '@17suit/ui';
import { useTranslation } from '@17suit/i18n/react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { InlineError, InlineStatus, ListSkeleton } from '@/components/seven-rc-ui';
import {
  usePreferences,
  useUpdatePreferences,
  type NotificationPreference,
  type NotificationPreferenceState,
} from '@/lib/notifications';

const preferencesSchema = z.object({
  preferences: z.array(
    z.object({
      type: z.string(),
      channel: z.string(),
      enabled: z.boolean(),
    }),
  ),
});
type PreferencesValues = z.infer<typeof preferencesSchema>;

/**
 * One switch per notice type and channel; the in-app list is always on.
 * Locked pairs (security email) are shown checked and disabled, and never sent.
 */
export function NotificationPreferencesForm() {
  const { t } = useTranslation('notifications');
  const query = usePreferences();

  if (query.isPending) return <ListSkeleton rows={2} label={t('page.preferencesTitle')} />;
  if (query.isError) return <InlineError message={t('page.loadError')} />;
  return <PreferencesForm preferences={query.data} />;
}

/** Mounted with loaded data, so the defaults need no syncing effect. */
function PreferencesForm({ preferences }: { preferences: NotificationPreferenceState[] }) {
  const { t } = useTranslation('notifications');
  const mutation = useUpdatePreferences();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<PreferencesValues>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      preferences: preferences.map(({ type, channel, enabled }) => ({ type, channel, enabled })),
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    setNotice(null);
    try {
      // Disabled (locked) inputs submit no value; send only what the user can change.
      const changes = preferences.flatMap((preference, index): NotificationPreference[] =>
        preference.locked
          ? []
          : [
              {
                type: preference.type,
                channel: preference.channel,
                enabled: values.preferences[index]?.enabled ?? preference.enabled,
              },
            ],
      );
      await mutation.mutateAsync(changes);
      setNotice(t('page.saved'));
    } catch {
      setError(t('panel.error'));
    }
  });
  const saving = mutation.isPending || formState.isSubmitting;

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      aria-labelledby="notification-preferences-title"
      className="grid gap-sm"
      noValidate
    >
      <h2 id="notification-preferences-title" className="m-0 font-arvo text-xl text-text">
        {t('page.preferencesTitle')}
      </h2>
      <p className="m-0 max-w-[var(--container-measure)] text-md leading-[1.5] text-muted">
        {t('page.preferencesHint')}
      </p>
      <fieldset className="m-0 grid gap-xs border-0 p-0">
        <legend className="sr-only">{t('page.preferencesTitle')}</legend>
        {preferences.map((preference, index) => (
          <label
            key={`${preference.type}:${preference.channel}`}
            className="flex items-center gap-sm text-md leading-[1.4] text-text"
          >
            <input
              type="checkbox"
              className="h-[18px] w-[18px]"
              {...(preference.locked
                ? { checked: true, disabled: true, readOnly: true }
                : register(`preferences.${index}.enabled`))}
            />
            <span>
              {t(`page.typeLabels.${preference.type}`)}
              <span className="text-muted"> · {t(`page.channels.${preference.channel}`)}</span>
              {preference.locked ? (
                <span className="block text-sm leading-[18px] text-muted">{t('page.locked')}</span>
              ) : null}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-sm">
        <AppButton type="submit" fullWidth={false} disabled={saving} aria-busy={saving}>
          {saving ? t('page.saving') : t('page.save')}
        </AppButton>
        <InlineStatus message={notice} />
      </div>
      <InlineError message={error} />
    </form>
  );
}
