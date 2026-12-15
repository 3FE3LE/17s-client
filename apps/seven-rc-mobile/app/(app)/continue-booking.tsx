import { useTranslation } from '@17suit/i18n/react';
import { AppButton, GapView, useAppTheme } from '@17suit/ui-native';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { FormError } from '../../components/form-field';
import { Screen } from '../../components/screen';
import { pendingBookingRouteParams } from '../../lib/pending-booking';
import { usePendingBooking } from '../../lib/pending-booking-store';

/**
 * Right after sign-in or sign-up with a slot picked on a public venue: the regular booking
 * screen opens with that slot preselected.
 */
export default function ContinueBookingScreen() {
  const { t } = useTranslation('mobile');
  const { theme } = useAppTheme();
  const router = useRouter();
  const { pick, clear } = usePendingBooking();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  const resume = useCallback(async () => {
    if (!pick) return;
    started.current = true;
    setFailed(false);
    try {
      await clear();
      router.replace({ pathname: '/reservations/new', params: pendingBookingRouteParams(pick) });
    } catch {
      setFailed(true);
    }
  }, [clear, pick, router]);

  // Starts once when the status line mounts (ref callbacks may run twice in strict mode).
  const startOnMount = useCallback(
    (node: unknown) => {
      if (!node || started.current || !pick) return;
      void resume();
    },
    [pick, resume],
  );

  if (pick === null && !started.current) return <Redirect href="/" />;

  return (
    <Screen title={t('continueBooking.title')} back={false}>
      <GapView gap="md">
        {failed ? (
          <>
            <FormError message={t('continueBooking.failed')} />
            <AppButton onPress={() => void resume()}>{t('common.retry')}</AppButton>
          </>
        ) : (
          <View ref={pick ? startOnMount : undefined}>
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24 }}
            >
              {t('continueBooking.working')}
            </Text>
          </View>
        )}
      </GapView>
    </Screen>
  );
}
