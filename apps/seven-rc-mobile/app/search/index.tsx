import { useTranslation } from '@17suit/i18n/react';
import {
  AppAlert,
  AppButton,
  AppInput,
  AppSkeleton,
  GapView,
  useAppTheme,
} from '@17suit/ui-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Screen } from '../../components/screen';
import { usePublicVenueSearch } from '../../lib/public-queries';
import { formatMoney } from '../../lib/reservation-format';
import { sportLabel } from '../../lib/sports';

/**
 * Public venue directory (no account): the player's way in. Searches on submit, not on
 * every keystroke, so typing costs no requests.
 */
export default function PublicSearchScreen() {
  const { t } = useTranslation('mobile');
  const { theme } = useAppTheme();
  const router = useRouter();
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const search = usePublicVenueSearch(term);
  const submit = () => setTerm(text.trim().slice(0, 80));

  return (
    <Screen
      title={t('publicSearch.title')}
      subtitle={t('publicSearch.body')}
      onRefresh={() => void search.refetch()}
      refreshing={search.isRefetching}
    >
      <GapView gap="md">
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <AppInput
              value={text}
              onChangeText={setText}
              label={t('publicSearch.label')}
              placeholder={t('publicSearch.placeholder')}
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={submit}
            />
          </View>
          <AppButton onPress={submit}>{t('publicSearch.submit')}</AppButton>
        </View>

        {search.isPending ? (
          <>
            <AppSkeleton height={112} rounded="lg" />
            <AppSkeleton height={112} rounded="lg" />
          </>
        ) : search.isError ? (
          <AppAlert
            variant="warning"
            title={t('publicSearch.loadError')}
            action={
              <AppButton variant="warning" onPress={() => void search.refetch()}>
                {t('common.retry')}
              </AppButton>
            }
          />
        ) : search.data.length === 0 ? (
          <GapView gap="sm">
            <Text style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24 }}>
              {term ? t('publicSearch.empty', { query: term }) : t('publicSearch.emptyAll')}
            </Text>
            {term ? (
              <AppButton
                variant="neutral"
                onPress={() => {
                  setText('');
                  setTerm('');
                }}
              >
                {t('publicSearch.clear')}
              </AppButton>
            ) : null}
          </GapView>
        ) : (
          search.data.map((venue) => (
            <Pressable
              key={venue.slug}
              accessibilityRole="button"
              accessibilityLabel={venue.name}
              onPress={() =>
                router.push({ pathname: '/search/[slug]', params: { slug: venue.slug } })
              }
              style={({ pressed }) => ({
                gap: 6,
                padding: 16,
                borderRadius: 14,
                backgroundColor: theme.colors.surface,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: '700' }}>
                {venue.name}
              </Text>
              {venue.address ? (
                <Text style={{ color: theme.colors.muted, fontSize: 14, lineHeight: 18 }}>
                  {venue.address}
                </Text>
              ) : null}
              <Text style={{ color: theme.colors.text, fontSize: 14, lineHeight: 18 }}>
                {[
                  ...venue.sportTypes.map((sport) => sportLabel(sport, t)),
                  t('publicSearch.courts', { count: venue.pitchCount }),
                ].join(' · ')}
              </Text>
              {venue.fromPriceMinor ? (
                <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: '700' }}>
                  {t('publicSearch.from', {
                    amount:
                      formatMoney(venue.fromPriceMinor, venue.currency, t('intlLocale')) ?? '',
                  })}
                </Text>
              ) : null}
            </Pressable>
          ))
        )}
      </GapView>
    </Screen>
  );
}
