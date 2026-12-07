import { isOwnerDraftComplete, submitOwnerDraft } from '@17suit/module-seven-reservations-club';
import {
  useCurrentUserRoleQuery,
  useSetCurrentUserRoleMutation,
} from '@17suit/module-seven-reservations-club/client';
import { useTranslation } from '@17suit/i18n/react';
import { AppButton, GapView, useAppTheme } from '@17suit/ui-native';
import { useUser } from '@clerk/clerk-expo';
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
 * End of the owner wizard, right after sign-up: owner role (if the account has none), then
 * venue, court, hours, price and publish. Progress is saved into the draft after each
 * step, so "Try again" resumes instead of creating a second venue.
 */
export default function PublishDraftScreen() {
  const { t: tv } = useTranslation('venue');
  const { theme } = useAppTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const api = useOwnerApi();
  const setRole = useSetCurrentUserRoleMutation();
  const { user } = useUser();
  const { role, isLoading } = useCurrentUserRoleQuery({
    userId: user?.id,
    enabled: Boolean(user?.id),
  });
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
      if (role !== 'OWNER') await setRole.mutateAsync('OWNER');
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
  }, [api, queryClient, role, router, setRole]);

  // A new account (no role) publishes as soon as the status line mounts; a player account
  // confirms first. Ref callbacks can run twice (strict mode): `started` keeps it to one.
  const startOnMount = useCallback(
    (node: unknown) => {
      if (!node || started.current || isLoading || role === 'PLAYER') return;
      void publish();
    },
    [isLoading, publish, role],
  );

  return (
    <Screen title={tv('wizard.publishing.title')} back={false}>
      <GapView gap="md">
        {phase === 'working' || (phase === 'idle' && !isLoading && role !== 'PLAYER') ? (
          <Text
            ref={startOnMount}
            accessibilityLiveRegion="polite"
            style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24 }}
          >
            {tv('wizard.publishing.working')}
          </Text>
        ) : null}
        {phase === 'idle' && role === 'PLAYER' ? (
          <>
            <Text
              accessibilityRole="header"
              style={{ color: theme.colors.text, fontSize: 20, fontWeight: '700' }}
            >
              {tv('wizard.publishing.playerTitle')}
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 16, lineHeight: 24 }}>
              {tv('wizard.publishing.playerBody')}
            </Text>
            <AppButton onPress={() => void publish()}>
              {tv('wizard.publishing.playerConfirm')}
            </AppButton>
          </>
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
