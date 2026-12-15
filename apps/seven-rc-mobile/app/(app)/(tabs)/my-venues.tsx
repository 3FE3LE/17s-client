import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from '@17suit/i18n/react';
import { Feather } from '@expo/vector-icons';
import { sevenRcQueryKeys } from '@17suit/module-seven-reservations-club/client';
import {
  AppAlert,
  AppButton,
  AppEmpty,
  AppSkeleton,
  GapView,
  useAppTheme,
} from '@17suit/ui-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Screen } from '../../../components/screen';
import {
  OWNER_INBOX_MAX_VENUES,
  ownerReservationsRange,
  useOwnerVenuesQuery,
  useOwnerVenuesReservationsQueries,
  type VenueReservation,
} from '../../../lib/owner-queries';
import { VenueCard } from '../../../components/venue-card';
import { OwnerReservationCard } from '../../../components/owner-reservation-card';
import { Caption, SectionTitle } from '../../../components/section-text';
import { humanizeError } from '../../../lib/error-messages';
import { isAwaitingOwner } from '../../../lib/reservation-format';
import { formatUpdatedAgo, useNow, useScreenFocus } from '../../../lib/focus';
import { useOwnerReservationActions } from '../../../lib/use-owner-reservation-actions';
import { usePullRefresh } from '../../../lib/use-pull-refresh';
import { OwnerActionSheet } from '../../../components/owner-action-sheet';

/** Owner inbox refresh cadence while this tab is on screen. */
const PENDING_POLL_MS = 45_000;
/** Returning to home skips what was fetched this recently: the API allows 60 requests a minute. */
const FOCUS_REFRESH_MIN_AGE_MS = 10_000;
const MAX_INBOX_ITEMS = 10;

interface InboxItem {
  reservation: VenueReservation;
  venueName: string;
  timeZone: string | undefined;
}

/**
 * "My venues" tab: the owner inbox and the venues this account manages. Any account can
 * own venues; with none yet, the tab offers the setup wizard (`/start`).
 */
export default function MyVenuesScreen() {
  const router = useRouter();
  const { t } = useTranslation('mobile');
  const queryClient = useQueryClient();
  const { theme } = useAppTheme();
  const venuesQuery = useOwnerVenuesQuery();
  const venues = useMemo(() => venuesQuery.data ?? [], [venuesQuery.data]);
  const [range] = useState(() => ownerReservationsRange());

  const refreshOwnerData = useCallback(
    () => queryClient.invalidateQueries({ queryKey: sevenRcQueryKeys.ownerVenues }),
    [queryClient],
  );
  const pullRefresh = usePullRefresh(refreshOwnerData);
  // Back on home from a venue or the profile tab. The app returning to the
  // foreground is covered by the reservation queries' refetchOnWindowFocus.
  const refreshOnFocus = useCallback(
    () =>
      queryClient.refetchQueries({
        queryKey: sevenRcQueryKeys.ownerVenues,
        type: 'active',
        predicate: (query) => Date.now() - query.state.dataUpdatedAt > FOCUS_REFRESH_MIN_AGE_MS,
      }),
    [queryClient],
  );
  const focused = useScreenFocus(refreshOnFocus);
  const now = useNow(30_000);

  const venueIds = useMemo(() => venues.map((venue) => venue.id), [venues]);
  const reservationQueries = useOwnerVenuesReservationsQueries(
    venueIds,
    range.from,
    range.to,
    focused ? PENDING_POLL_MS : false,
  );
  const actions = useOwnerReservationActions();

  const { inbox, pendingByVenue } = useMemo(() => {
    const items: InboxItem[] = [];
    const counts = new Map<string, number>();
    reservationQueries.forEach((query, index) => {
      const venue = venues[index];
      if (!venue) return;
      for (const reservation of query.data ?? []) {
        if (!isAwaitingOwner(reservation, now)) continue;
        counts.set(venue.id, (counts.get(venue.id) ?? 0) + 1);
        items.push({ reservation, venueName: venue.name, timeZone: venue.timezone });
      }
    });
    items.sort(
      (a, b) =>
        new Date(a.reservation.startAt).getTime() - new Date(b.reservation.startAt).getTime(),
    );
    return { inbox: items, pendingByVenue: counts };
  }, [reservationQueries, venues, now]);

  const inboxLoading = reservationQueries.some((query) => query.isLoading);
  const inboxError = reservationQueries.find((query) => query.error)?.error ?? null;
  // The inbox is only as fresh as its oldest venue, e.g. one whose poll is failing.
  const updateTimes = reservationQueries
    .map((query) => query.dataUpdatedAt)
    .filter((updatedAt) => updatedAt > 0);
  const updatedLabel =
    updateTimes.length > 0 ? formatUpdatedAgo(Math.min(...updateTimes), now, t) : null;

  const visibleInbox = inbox.slice(0, MAX_INBOX_ITEMS);
  const hiddenInbox = inbox.length - visibleInbox.length;

  return (
    <Screen
      title={t('tabs.myVenues')}
      subtitle={t('home.ownerSubtitle')}
      back={false}
      onRefresh={pullRefresh.onRefresh}
      refreshing={pullRefresh.refreshing}
    >
      <GapView gap="md">
        <OwnerActionSheet actions={actions} />
        {venues.length > 0 ? (
          <GapView gap="sm">
            <SectionTitle>
              {inbox.length > 0
                ? t('home.toConfirmCount', { count: inbox.length })
                : t('home.toConfirm')}
            </SectionTitle>
            {updatedLabel ? <Caption>{updatedLabel}</Caption> : null}

            {inboxLoading && inbox.length === 0 ? <AppSkeleton height={140} rounded="lg" /> : null}

            {inboxError ? (
              <AppAlert
                variant="warning"
                title={t('home.inboxError')}
                description={humanizeError(inboxError, t, 'load')}
                action={
                  <AppButton variant="warning" onPress={() => void refreshOwnerData()}>
                    {t('common.retry')}
                  </AppButton>
                }
              />
            ) : null}

            {!inboxLoading && !inboxError && inbox.length === 0 ? (
              <Caption>{t('home.inboxEmpty')}</Caption>
            ) : null}

            {visibleInbox.map((item) => (
              <OwnerReservationCard
                key={item.reservation.id}
                reservation={item.reservation}
                venueName={venues.length > 1 ? item.venueName : undefined}
                timeZone={item.timeZone}
                now={now}
                actions={actions}
              />
            ))}

            {hiddenInbox > 0 ? (
              <Caption>{t('home.inboxHidden', { count: hiddenInbox })}</Caption>
            ) : null}
            {venues.length > OWNER_INBOX_MAX_VENUES ? (
              <Caption>{t('home.inboxVenueCap', { count: OWNER_INBOX_MAX_VENUES })}</Caption>
            ) : null}
          </GapView>
        ) : null}

        <SectionTitle>{t('home.myVenues')}</SectionTitle>

        {venuesQuery.isLoading ? (
          <GapView gap="sm">
            <AppSkeleton height={96} rounded="lg" />
            <AppSkeleton height={96} rounded="lg" />
          </GapView>
        ) : null}

        {venuesQuery.error ? (
          <AppAlert
            variant="warning"
            title={t('home.venuesError')}
            description={humanizeError(venuesQuery.error, t, 'load')}
            action={
              <AppButton
                variant="warning"
                onPress={() => {
                  void venuesQuery.refetch();
                }}
              >
                {t('common.retry')}
              </AppButton>
            }
          />
        ) : null}

        {!venuesQuery.isLoading && !venuesQuery.error && venues.length === 0 ? (
          <AppEmpty
            title={t('home.noVenuesTitle')}
            description={t('home.noVenuesDescription')}
            icon={<Feather name="plus" size={20} color={theme.colors.brandPrimary} />}
            actionLabel={t('home.createVenue')}
            onAction={() => router.push('/start')}
          />
        ) : null}

        {venues.map((venue) => (
          <VenueCard
            key={venue.id}
            venue={venue}
            pendingCount={pendingByVenue.get(venue.id) ?? 0}
          />
        ))}

        {venues.length > 0 ? (
          <AppButton variant="neutral" onPress={() => router.push('/complexes/new')}>
            {t('home.createVenue')}
          </AppButton>
        ) : null}
      </GapView>
    </Screen>
  );
}
