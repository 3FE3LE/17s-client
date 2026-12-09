import { isOwnerDraftComplete, submitOwnerDraft } from '@17suit/module-seven-reservations-club';
import { useTranslation } from '@17suit/i18n/react';
import { AppButton, GapView, useAppTheme } from '@17suit/ui-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Text } from 'react-native';
import { FormError } from '../../components/form-field';
import { Screen } from '../../components/screen';
import { ownerDraftStore } from '../../lib/owner-draft-store';
import { useOwnerApi } from '../../lib/owner-queries';

type Phase = 'idle' | 'working' | 'failed' | 'noDraft';

/**
 * End of the owner wizard, right after sign-up or from the wizard when signed in:
 * venue, court, hours, price and publish. Progress is saved into the draft after each
 * step, so "Try again" resumes instead of creating a second venue.
 */
export default function PublishDraftScreen() {
  const { t: tv } = useTranslation('venue');
  const { theme } = useAppTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const api = useOwnerApi();
  const [phase, setPhase] = useState<Phase>('idle');
  const started = useRef(false);

  const publish = useCallback(async () => {
    started.current = true;
    setPhase('working');
    const draft = await ownerDraftStore.load();
    if (!isOwnerDraftComplete(draft)) {
      setPhase('noDraft');
      return;
    }
    try {
      await submitOwnerDraft(api, draft, (progress) =>
        ownerDraftStore.save({ ...draft, progress }),
      );
      await ownerDraftStore.clear();
      await queryClient.invalidateQueries({ queryKey: ['seven-rc'] });
      router.replace('/home');
    } catch (error) {
      if (__DEV__) console.warn('[publish-draft] failed', error);
      setPhase('failed');
    }
  }, [api, queryClient, router]);

  // Publishes as soon as the status line mounts; any account can own venues, so there is
  // nothing to confirm. Ref callbacks can run twice (strict mode): `started` keeps it to one.
  const startOnMount = useCallback(
    (node: unknown) => {
      if (!node || started.current) return;
      void publish();
    },
    [publish],
  );

  return (
    <Screen title={tv('wizard.publishing.title')} back={false}>
      <GapView gap="md">
        {phase === 'working' || phase === 'idle' ? (
          <Text
            ref={startOnMount}
            accessibilityLiveRegion="polite"
            style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24 }}
          >
            {tv('wizard.publishing.working')}
          </Text>
        ) : null}
        {phase === 'failed' ? (
          <>
            <FormError message={tv('wizard.publishing.failed')} />
            <AppButton onPress={() => void publish()}>{tv('wizard.publishing.retry')}</AppButton>
          </>
        ) : null}
        {phase === 'noDraft' ? (
          <>
            <Text style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24 }}>
              {tv('wizard.publishing.noDraft')}
            </Text>
            <AppButton onPress={() => router.replace('/home')}>{tv('wizard.back')}</AppButton>
          </>
        ) : null}
      </GapView>
    </Screen>
  );
}
