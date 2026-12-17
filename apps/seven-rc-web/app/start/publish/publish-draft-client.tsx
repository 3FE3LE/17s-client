'use client';

import { isOwnerDraftComplete, submitOwnerDraft } from '@17suit/module-seven-reservations-club';
import { useTranslation } from '@17suit/i18n/react';
import { AppButton, AppFrame, buttonRecipe, cx } from '@17suit/ui';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { InlineError } from '@/components/seven-rc-ui';
import { getWebOwnerDraftStore } from '@/lib/owner-draft-store';
import { useOwnerApi } from '@/lib/owner-queries';

type Phase = 'working' | 'failed' | 'noDraft';

/**
 * Publishes the wizard draft right after sign-up (or straight from the wizard when already
 * signed in): venue, pitch, hours, price and publish through `submitOwnerDraft`. Any account
 * can own venues; there is no role to pick. Each step is
 * saved back into the draft, so "Try again" resumes instead of creating a second venue.
 */
export function PublishDraftClient() {
  const { t } = useTranslation('venue');
  const router = useRouter();
  const queryClient = useQueryClient();
  const api = useOwnerApi();
  const [phase, setPhase] = useState<Phase>('working');
  const started = useRef(false);

  const publish = useCallback(async () => {
    setPhase('working');
    const store = getWebOwnerDraftStore();
    const draft = (await store?.load()) ?? null;
    if (!isOwnerDraftComplete(draft)) {
      setPhase('noDraft');
      return;
    }
    try {
      await submitOwnerDraft(api, draft, (progress) => store?.save({ ...draft, progress }));
      await store?.clear();
      await queryClient.invalidateQueries({ queryKey: ['seven-rc'] });
      router.replace('/owner');
    } catch {
      setPhase('failed');
    }
  }, [api, queryClient, router]);

  // Runs once when the status line mounts (strict mode calls ref callbacks twice).
  const startOnMount = useCallback(
    (node: HTMLParagraphElement | null) => {
      if (!node || started.current) return;
      started.current = true;
      void publish();
    },
    [publish],
  );

  return (
    <AppFrame appName={t('wizard.publishing.title')}>
      {phase === 'working' ? (
        <p
          ref={startOnMount}
          role="status"
          aria-live="polite"
          className="m-0 text-md leading-[1.5] text-text"
        >
          {t('wizard.publishing.working')}
        </p>
      ) : null}

      {phase === 'failed' ? (
        <div className="grid max-w-[var(--container-form)] gap-sm">
          <InlineError message={t('wizard.publishing.failed')} />
          <AppButton onPress={() => void publish()}>{t('wizard.publishing.retry')}</AppButton>
        </div>
      ) : null}

      {phase === 'noDraft' ? (
        <div className="grid max-w-[var(--container-form)] gap-sm">
          <p className="m-0 text-md leading-[1.5] text-text">{t('wizard.publishing.noDraft')}</p>
          <Link
            href="/start"
            className={cx(
              buttonRecipe({ intent: 'primary', size: 'lg', platform: 'web', fullWidth: false }),
            )}
          >
            {t('wizard.publishing.start')}
          </Link>
        </div>
      ) : null}
    </AppFrame>
  );
}
