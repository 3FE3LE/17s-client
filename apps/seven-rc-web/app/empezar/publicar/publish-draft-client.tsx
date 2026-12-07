'use client';

import { isOwnerDraftComplete, submitOwnerDraft } from '@17suit/module-seven-reservations-club';
import { useSetCurrentUserRoleMutation } from '@17suit/module-seven-reservations-club/client';
import { useTranslation } from '@17suit/i18n/react';
import { AppButton, AppFrame, buttonRecipe, cx } from '@17suit/ui';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { InlineError } from '@/components/seven-rc-ui';
import { getWebOwnerDraftStore } from '@/lib/owner-draft-store';
import { useOwnerApi } from '@/lib/owner-queries';
import type { AppRole } from '@/lib/role';

type Phase = 'working' | 'confirmPlayer' | 'failed' | 'noDraft';

/**
 * Publishes the wizard draft right after sign-up: owner role (when the account has none),
 * then venue, pitch, hours, price and publish through `submitOwnerDraft`. Each step is
 * saved back into the draft, so "Try again" resumes instead of creating a second venue.
 */
export function PublishDraftClient({ initialRole }: { initialRole: AppRole | null }) {
  const { t } = useTranslation('venue');
  const router = useRouter();
  const queryClient = useQueryClient();
  const api = useOwnerApi();
  const setRole = useSetCurrentUserRoleMutation();
  const [phase, setPhase] = useState<Phase>(initialRole === 'PLAYER' ? 'confirmPlayer' : 'working');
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
      if (initialRole !== 'OWNER') await setRole.mutateAsync('OWNER');
      await submitOwnerDraft(api, draft, (progress) => store?.save({ ...draft, progress }));
      await store?.clear();
      await queryClient.invalidateQueries({ queryKey: ['seven-rc'] });
      router.replace('/owner');
    } catch {
      setPhase('failed');
    }
  }, [api, initialRole, queryClient, router, setRole]);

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

      {phase === 'confirmPlayer' ? (
        <section
          aria-labelledby="player-title"
          className="grid max-w-[var(--container-form)] gap-sm"
        >
          <h2 id="player-title" className="m-0 font-arvo text-lg leading-[1.3] text-text">
            {t('wizard.publishing.playerTitle')}
          </h2>
          <p className="m-0 text-md leading-[1.5] text-muted">
            {t('wizard.publishing.playerBody')}
          </p>
          <AppButton
            onPress={() => {
              started.current = true;
              void publish();
            }}
          >
            {t('wizard.publishing.playerConfirm')}
          </AppButton>
        </section>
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
            href="/empezar"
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
