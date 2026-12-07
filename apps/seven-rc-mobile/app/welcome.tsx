import { useTranslation } from '@17suit/i18n/react';
import { AppButton, AppLinkAction, GapView, useAppTheme } from '@17suit/ui-native';
import { useRouter } from 'expo-router';
import { Image, Text, View } from 'react-native';
import { Screen } from '../components/screen';
import logo from '../assets/icon-17suit.png';

/**
 * Signed-out entry. Players browse venues and pick a slot (/search) and owners build their
 * venue (/start) without an account (deferred sign-up); sign-in stays one tap away.
 */
export default function WelcomeScreen() {
  const { t } = useTranslation('mobile');
  const { theme } = useAppTheme();
  const router = useRouter();

  return (
    <Screen
      title={t('welcome.title')}
      back={false}
      showLanguageSelect
      footer={
        <>
          <AppButton onPress={() => router.push('/search')}>{t('welcome.findCourt')}</AppButton>
          <AppButton variant="neutral" onPress={() => router.push('/start')}>
            {t('welcome.publish')}
          </AppButton>
          <Text
            style={{ color: theme.colors.muted, fontSize: 13, lineHeight: 18, textAlign: 'center' }}
          >
            {t('welcome.publishHint')}
          </Text>
          <View style={{ alignItems: 'center' }}>
            <AppLinkAction onPress={() => router.push('/sign-in')}>
              {t('welcome.signIn')}
            </AppLinkAction>
          </View>
        </>
      }
    >
      <GapView gap="md">
        <Image source={logo} accessibilityIgnoresInvertColors style={{ width: 96, height: 96 }} />
        <Text style={{ color: theme.colors.text, fontSize: 18, lineHeight: 26 }}>
          {t('welcome.body')}
        </Text>
      </GapView>
    </Screen>
  );
}
