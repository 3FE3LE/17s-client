import { useOAuth } from '@clerk/clerk-expo';
import { useTranslation } from '@17suit/i18n/react';
import { AppButton } from '@17suit/ui-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { GoogleMark } from './google-mark';

WebBrowser.maybeCompleteAuthSession();

/**
 * "Continue with Google" for sign-in and sign-up alike: Clerk signs in an existing account
 * or creates a new one. On success the splash (`/`) decides where to go (role onboarding,
 * pending booking or owner draft).
 */
export function GoogleAuthButton({ onError }: { onError: (message: string | null) => void }) {
  const router = useRouter();
  const { t } = useTranslation('mobile');
  const { startOAuthFlow } = useOAuth({ strategy: 'oauth_google' });
  const [busy, setBusy] = useState(false);

  const continueWithGoogle = async () => {
    onError(null);
    setBusy(true);
    try {
      const { createdSessionId, setActive } = await startOAuthFlow();
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        router.replace('/');
        return;
      }
      // Cancelled in the browser, or Clerk needs data Google did not give: stay here.
      onError(t('auth.googleFailed'));
    } catch {
      onError(t('auth.googleFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppButton
      variant="neutral"
      onPress={() => void continueWithGoogle()}
      disabled={busy}
      busy={busy}
      icon={<GoogleMark />}
    >
      {t('auth.google')}
    </AppButton>
  );
}
