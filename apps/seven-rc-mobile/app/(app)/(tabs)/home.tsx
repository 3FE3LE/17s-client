import { useMemo, useState } from 'react';
import { useTranslation } from '@17suit/i18n/react';
import { Feather } from '@expo/vector-icons';
import {
  AppAlert,
  AppButton,
  AppEmpty,
  AppInput,
  AppSkeleton,
  AppTypography,
  GapView,
  useAppTheme,
} from '@17suit/ui-native';
import { useRouter } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { Screen } from '../../../components/screen';
import { useMyReservationsQuery, usePlayerVenuesQuery } from '../../../lib/player-queries';
import { PlayerVenueCard } from '../../../components/player-venue-card';
import { ReservationRow } from '../../../components/reservation-row';
import { Caption, SectionTitle } from '../../../components/section-text';
import { humanizeError } from '../../../lib/error-messages';
import { isReservationUpcoming } from '../../../lib/reservation-format';
import { useNow } from '../../../lib/focus';
import { usePullRefresh } from '../../../lib/use-pull-refresh';
import { venueRouteParams } from '../../../lib/venue-params';

const MAX_UPCOMING = 3;
const MAX_HISTORY = 20;
const MAX_VENUES = 6;

/** Low-weight disclosure row ("Ver historial (4)"). */
function DisclosureLink({
  label,
  expanded,
  onPress,
}: {
  label: string;
  expanded: boolean;
  onPress: () => void;
}) {
  const { theme } = useAppTheme();
  const type = theme.typography.styles.button;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      style={({ pressed }) => ({
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Feather
        name={expanded ? 'chevron-up' : 'chevron-down'}
        size={18}
        color={theme.colors.text}
      />
      <Text
        style={{ color: theme.colors.text, fontFamily: type.nativeFamily, fontSize: type.fontSize }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useTranslation('mobile');
  const { theme } = useAppTheme();
  const iconColor = theme.colors.brandPrimary;
  const [searchText, setSearchText] = useState('');
  // Search runs on submit, not per keystroke, so typing costs no requests.
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showAllVenues, setShowAllVenues] = useState(false);
  const now = useNow(60_000);
  const myReservationsQuery = useMyReservationsQuery({ refetchOnWindowFocus: true });
  const playerVenuesQuery = usePlayerVenuesQuery(searchQuery || undefined);

  const { nextReservation, upcoming, past } = useMemo(() => {
    const all = myReservationsQuery.data ?? [];
    const active = all
      .filter((reservation) => isReservationUpcoming(reservation, now))
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
    const activeIds = new Set(active.map((reservation) => reservation.id));
    const history = all
      .filter((reservation) => !activeIds.has(reservation.id))
      .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());
    return { nextReservation: active[0] ?? null, upcoming: active.slice(1), past: history };
  }, [myReservationsQuery.data, now]);

  const playerVenues = playerVenuesQuery.data ?? [];
  const visibleVenues = showAllVenues ? playerVenues : playerVenues.slice(0, MAX_VENUES);
  const pullRefresh = usePullRefresh(() =>
    Promise.all([myReservationsQuery.refetch(), playerVenuesQuery.refetch()]),
  );
  const openReservation = (id: string) => router.push(`/reservations/${id}`);
  const submitSearch = () => setSearchQuery(searchText.trim());
  const clearSearch = () => {
    setSearchText('');
    setSearchQuery('');
  };

  const visibleUpcoming = showAllUpcoming ? upcoming : upcoming.slice(0, MAX_UPCOMING);
  const visibleHistory = past.slice(0, MAX_HISTORY);
  const lastPast = past[0] ?? null;
  const firstVenue = playerVenues[0] ?? null;

  let emptyAction: { label: string; onPress: () => void } | null = null;
  if (lastPast?.venue) {
    const venue = lastPast.venue;
    emptyAction = {
      label: t('home.bookAgain', { venue: venue.name }),
      onPress: () =>
        router.push({
          pathname: '/reservations/new',
          params: { ...venueRouteParams(venue), pitchId: lastPast.pitchId },
        }),
    };
  } else if (firstVenue) {
    emptyAction = {
      label: t('home.seeCourts', { venue: firstVenue.name }),
      onPress: () =>
        router.push({ pathname: '/venues/[venueId]', params: venueRouteParams(firstVenue) }),
    };
  }

  return (
    <Screen
      title={t('home.title')}
      subtitle={t('home.playerSubtitle')}
      back={false}
      onRefresh={pullRefresh.onRefresh}
      refreshing={pullRefresh.refreshing}
    >
      <GapView gap="md">
        <SectionTitle>{t('home.nextReservation')}</SectionTitle>

        {myReservationsQuery.isLoading ? <AppSkeleton height={120} rounded="lg" /> : null}

        {myReservationsQuery.error ? (
          <AppAlert
            variant="warning"
            title={t('home.reservationsError')}
            description={humanizeError(myReservationsQuery.error, t, 'load')}
            action={
              <AppButton
                variant="warning"
                onPress={() => {
                  void myReservationsQuery.refetch();
                }}
              >
                {t('common.retry')}
              </AppButton>
            }
          />
        ) : null}

        {nextReservation ? (
          <ReservationRow
            featured
            reservation={nextReservation}
            onPress={() => openReservation(nextReservation.id)}
          />
        ) : null}

        {!myReservationsQuery.isLoading && !myReservationsQuery.error && !nextReservation ? (
          <AppEmpty
            title={t('home.noUpcomingTitle')}
            description={t('home.noUpcomingDescription')}
            icon={<Feather name="calendar" size={20} color={iconColor} />}
            {...(emptyAction
              ? { actionLabel: emptyAction.label, onAction: emptyAction.onPress }
              : {})}
          />
        ) : null}

        <SectionTitle>{t('home.venues')}</SectionTitle>

        <AppInput
          value={searchText}
          onChangeText={(value) => {
            setSearchText(value);
            if (value.trim().length === 0) setSearchQuery('');
          }}
          label={t('home.searchLabel')}
          placeholder={t('home.searchPlaceholder')}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          onSubmitEditing={submitSearch}
          leftIcon={<Feather name="search" size={16} color={theme.colors.muted} />}
          {...(searchText.length > 0
            ? {
                rightIcon: <Feather name="x" size={16} color={theme.colors.muted} />,
                onRightIconPress: clearSearch,
                rightIconAccessibilityLabel: t('home.clearSearch'),
              }
            : {})}
        />

        {playerVenuesQuery.isLoading ? (
          <GapView gap="sm">
            <AppSkeleton height={96} rounded="lg" />
            <AppSkeleton height={96} rounded="lg" />
          </GapView>
        ) : null}

        {playerVenuesQuery.error ? (
          <AppAlert
            variant="warning"
            title={t('home.playerVenuesError')}
            description={humanizeError(playerVenuesQuery.error, t, 'load')}
            action={
              <AppButton
                variant="warning"
                onPress={() => {
                  void playerVenuesQuery.refetch();
                }}
              >
                {t('common.retry')}
              </AppButton>
            }
          />
        ) : null}

        {!playerVenuesQuery.isLoading && !playerVenuesQuery.error && playerVenues.length === 0 ? (
          searchQuery ? (
            <AppEmpty
              title={t('home.noResults', { query: searchQuery })}
              description={t('home.noResultsDescription')}
              icon={<Feather name="search" size={20} color={iconColor} />}
              actionLabel={t('home.seeAll')}
              onAction={clearSearch}
            />
          ) : (
            <AppEmpty
              title={t('home.noPlayerVenuesTitle')}
              description={t('home.noPlayerVenuesDescription')}
              icon={<Feather name="map-pin" size={20} color={iconColor} />}
            />
          )
        ) : null}

        {visibleVenues.map((venue) => (
          <PlayerVenueCard key={venue.id} venue={venue} />
        ))}
        {playerVenues.length > MAX_VENUES ? (
          <DisclosureLink
            label={
              showAllVenues
                ? t('common.seeLess')
                : t('home.seeAllVenues', { count: playerVenues.length })
            }
            expanded={showAllVenues}
            onPress={() => setShowAllVenues((current) => !current)}
          />
        ) : null}

        {upcoming.length > 0 || past.length > 0 ? (
          <SectionTitle>{t('home.myReservations')}</SectionTitle>
        ) : null}

        {upcoming.length > 0 ? (
          <GapView gap="sm">
            <AppTypography variant="body" color={theme.colors.muted} accessibilityRole="header">
              {t('home.upcomingCount', { count: upcoming.length })}
            </AppTypography>
            {visibleUpcoming.map((reservation) => (
              <ReservationRow
                key={reservation.id}
                reservation={reservation}
                onPress={() => openReservation(reservation.id)}
              />
            ))}
            {upcoming.length > MAX_UPCOMING ? (
              <DisclosureLink
                label={
                  showAllUpcoming
                    ? t('common.seeLess')
                    : t('home.seeAllUpcoming', { count: upcoming.length })
                }
                expanded={showAllUpcoming}
                onPress={() => setShowAllUpcoming((current) => !current)}
              />
            ) : null}
          </GapView>
        ) : null}

        {past.length > 0 ? (
          <GapView gap="sm">
            <DisclosureLink
              label={
                showHistory ? t('home.hideHistory') : t('home.showHistory', { count: past.length })
              }
              expanded={showHistory}
              onPress={() => setShowHistory((current) => !current)}
            />
            {showHistory
              ? visibleHistory.map((reservation) => (
                  <ReservationRow
                    key={reservation.id}
                    reservation={reservation}
                    onPress={() => openReservation(reservation.id)}
                  />
                ))
              : null}
            {showHistory && past.length > MAX_HISTORY ? (
              <Caption>{t('home.historyCap', { count: MAX_HISTORY })}</Caption>
            ) : null}
          </GapView>
        ) : null}
      </GapView>
    </Screen>
  );
}
