import { useTranslation } from '@17suit/i18n/react';
import {
  AppAlert,
  AppButton,
  AppScrollView,
  AppSkeleton,
  GapView,
  useAppTheme,
} from '@17suit/ui-native';
import { useAuth } from '@clerk/clerk-expo';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Screen } from '../../components/screen';
import { bookingDayChipCount } from '../../lib/booking-limits';
import { addDaysToDateKey, pendingBookingRouteParams } from '../../lib/pending-booking';
import { usePendingBooking } from '../../lib/pending-booking-store';
import { usePublicAvailability, usePublicVenue } from '../../lib/public-queries';
import { formatMoney } from '../../lib/reservation-format';
import { sportLabel } from '../../lib/sports';
import { venueRouteParams } from '../../lib/venue-params';

interface Pick {
  pitchId: string;
  startAt: string;
  localStartTime: string;
}

function dayLabel(dateKey: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dateKey}T12:00:00Z`));
}

/**
 * Public venue (no account): day, court and slot. Signed in, it opens the regular booking
 * screen with the slot preselected; signed out, it keeps the pick and asks for the account,
 * and the splash brings the player back to confirm (deferred sign-up).
 */
export default function PublicVenueScreen() {
  const { t } = useTranslation('mobile');
  const locale = t('intlLocale');
  const { theme } = useAppTheme();
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const venueQuery = usePublicVenue(slug);
  const [date, setDate] = useState<string | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [saving, setSaving] = useState(false);
  const pending = usePendingBooking();

  const venue = venueQuery.data;
  const day = date ?? venue?.today ?? null;
  const availability = usePublicAvailability(slug, day);

  if (venueQuery.isPending) {
    return (
      <Screen title="">
        <AppSkeleton height={200} rounded="lg" />
      </Screen>
    );
  }
  if (!venue || !day) {
    return (
      <Screen title="">
        <AppAlert
          variant="warning"
          title={t('publicVenue.loadError')}
          action={
            <AppButton variant="warning" onPress={() => void venueQuery.refetch()}>
              {t('common.retry')}
            </AppButton>
          }
        />
      </Screen>
    );
  }

  const days = Array.from({ length: bookingDayChipCount(venue.bookingHorizonDays) }, (_, index) =>
    addDaysToDateKey(venue.today, index),
  );

  const book = async () => {
    if (!pick) return;
    const next = {
      version: 1 as const,
      slug: venue.slug,
      venueParams: venueRouteParams(venue),
      pitchId: pick.pitchId,
      date: day,
      startAt: pick.startAt,
      savedAt: Date.now(),
    };
    if (isSignedIn) {
      router.push({ pathname: '/reservations/new', params: pendingBookingRouteParams(next) });
      return;
    }
    setSaving(true);
    try {
      await pending.save(next);
      router.push('/sign-up');
    } finally {
      setSaving(false);
    }
  };

  const chip = (selected: boolean) => ({
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: 12,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: selected ? theme.colors.brandPrimary : theme.colors.surface,
    backgroundColor: selected ? theme.colors.surface : 'transparent',
  });
  const chipText = (selected: boolean) => ({
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: selected ? ('700' as const) : ('400' as const),
  });
  const pitches = (availability.data?.pitches ?? [])
    .map((pitch) => ({
      ...pitch,
      free: pitch.slots.filter((slot) => slot.status === 'AVAILABLE'),
    }))
    .filter((pitch) => pitch.free.length > 0);

  return (
    <Screen
      title={venue.name}
      {...(venue.address ? { subtitle: venue.address } : {})}
      footer={
        <>
          <AppButton onPress={() => void book()} disabled={!pick || saving} busy={saving}>
            {pick
              ? t('publicVenue.book', { time: pick.localStartTime })
              : t('publicVenue.pickSlot')}
          </AppButton>
          {isSignedIn ? null : (
            <Text
              style={{
                color: theme.colors.muted,
                fontSize: 13,
                lineHeight: 18,
                textAlign: 'center',
              }}
            >
              {t('publicVenue.accountHint')}
            </Text>
          )}
        </>
      }
    >
      <GapView gap="md">
        <Text style={{ color: theme.colors.muted, fontSize: 14, lineHeight: 21 }}>
          {t('publicVenue.day')}
        </Text>
        <AppScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
            {days.map((key, index) => {
              const selected = key === day;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setDate(key);
                    setPick(null);
                  }}
                  style={chip(selected)}
                >
                  <Text style={chipText(selected)}>
                    {index === 0 ? t('publicVenue.today') : dayLabel(key, locale)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </AppScrollView>

        {availability.isPending ? (
          <AppSkeleton height={120} rounded="lg" />
        ) : availability.isError ? (
          <AppAlert
            variant="warning"
            title={t('publicVenue.loadError')}
            action={
              <AppButton variant="warning" onPress={() => void availability.refetch()}>
                {t('common.retry')}
              </AppButton>
            }
          />
        ) : pitches.length === 0 ? (
          <Text style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24 }}>
            {t('publicVenue.noSlots')}
          </Text>
        ) : (
          pitches.map((pitch) => (
            <View key={pitch.pitchId} style={{ gap: 8 }}>
              <Text
                accessibilityRole="header"
                style={{ color: theme.colors.text, fontSize: 16, fontWeight: '700' }}
              >
                {pitch.pitchName} · {sportLabel(pitch.sportType, t)}
              </Text>
              <View
                accessibilityRole="radiogroup"
                style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
              >
                {pitch.free.map((slot) => {
                  const selected = pick?.pitchId === pitch.pitchId && pick.startAt === slot.startAt;
                  const price = formatMoney(slot.priceMinor, pitch.currency, locale) ?? '';
                  return (
                    <Pressable
                      key={slot.startAt}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={t('publicVenue.slotLabel', {
                        time: slot.localStartTime,
                        price,
                      })}
                      onPress={() =>
                        setPick({
                          pitchId: pitch.pitchId,
                          startAt: slot.startAt,
                          localStartTime: slot.localStartTime,
                        })
                      }
                      style={chip(selected)}
                    >
                      <Text style={chipText(selected)}>{slot.localStartTime}</Text>
                      <Text style={{ color: theme.colors.muted, fontSize: 12 }}>{price}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </GapView>
    </Screen>
  );
}
