import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema, type SignInValues } from '@17suit/core';
import { useSignIn } from '@clerk/clerk-expo';
import { useTranslation } from '@17suit/i18n/react';
import { AppButton, AppDivider, AppLinkAction, GapView } from '@17suit/ui-native';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FormError, FormField } from '../../components/form-field';
import { GoogleAuthButton } from '../../components/google-auth-button';
import { Screen } from '../../components/screen';
import { authErrorText } from '../../lib/auth-errors';
import { humanizeClerkError } from '../../lib/error-messages';

export default function SignInScreen() {
  const router = useRouter();
  const { t } = useTranslation('mobile');
  const { isLoaded, signIn, setActive } = useSignIn();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const handlePasswordSignIn = handleSubmit(async (values) => {
    if (!isLoaded) return;
    setFormError(null);
    try {
      const result = await signIn.create({ identifier: values.email, password: values.password });

      if (result.status === 'complete' && result.createdSessionId) {
        await setActive?.({ session: result.createdSessionId });
        router.replace('/');
        return;
      }

      setFormError(t('auth.signIn.needsVerification'));
    } catch (err) {
      setFormError(humanizeClerkError(err, t('auth.signIn.failed'), t));
    }
  });

  return (
    <Screen
      back={false}
      showLanguageSelect
      title="Seven Reservations Club"
      subtitle={t('auth.signIn.subtitle')}
    >
      <GapView gap="sm">
        <GoogleAuthButton onError={setFormError} />

        <AppDivider />

        <Controller
          control={control}
          name="email"
          render={({ field, fieldState }) => (
            <FormField
              label={t('auth.email')}
              kind="email"
              value={field.value}
              onChangeText={field.onChange}
              placeholder={t('auth.emailPlaceholder')}
              error={authErrorText(fieldState.error?.message, t)}
              returnKeyType="next"
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field, fieldState }) => (
            <FormField
              label={t('auth.password')}
              kind="password"
              value={field.value}
              onChangeText={field.onChange}
              error={authErrorText(fieldState.error?.message, t)}
              returnKeyType="go"
              onSubmitEditing={() => {
                void handlePasswordSignIn();
              }}
            />
          )}
        />
        <FormError message={formError} />
        <AppButton onPress={handlePasswordSignIn} disabled={formState.isSubmitting}>
          {formState.isSubmitting ? t('auth.signIn.submitting') : t('auth.signIn.submit')}
        </AppButton>
        <View className="mt-2 flex-row flex-wrap items-center gap-4">
          <AppLinkAction onPress={() => router.push('/sign-up')}>
            {t('auth.createAccount')}
          </AppLinkAction>
          <AppLinkAction onPress={() => router.push('/forgot-password')}>
            {t('auth.signIn.forgot')}
          </AppLinkAction>
        </View>
      </GapView>
    </Screen>
  );
}
