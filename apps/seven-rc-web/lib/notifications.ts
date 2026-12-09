'use client';

import { ApiClient } from '@17suit/core';
import {
  createNotificationsApi,
  type AppNotification,
  type NotificationPreference,
  type NotificationsApi,
} from '@17suit/core/notifications';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationPreferences,
  useNotifications,
  useUnreadCount,
  useUpdateNotificationPreferences,
  type NotificationQueryOptions,
} from '@17suit/core/notifications-query';
import { useMemo } from 'react';
import {
  dateKeyInTimeZone,
  formatLongDate,
  formatTime,
  safeTimeZone,
  type Translate,
} from '@/lib/seven-rc-format';
import { useAccessToken } from '@/lib/use-access-token';

/** Same-origin BFF (`app/api/notifications`): the browser never calls the API directly. */
function useNotificationsApi(): NotificationsApi {
  const getAccessToken = useAccessToken();
  return useMemo(
    () => createNotificationsApi(new ApiClient({ baseUrl: '/api', getAccessToken })),
    [getAccessToken],
  );
}

export function useNotificationsList(options?: NotificationQueryOptions) {
  return useNotifications(useNotificationsApi(), options);
}

export function useUnreadNotificationsCount(options?: NotificationQueryOptions) {
  return useUnreadCount(useNotificationsApi(), options);
}

export function useMarkRead() {
  return useMarkNotificationRead(useNotificationsApi());
}

export function useMarkAllRead() {
  return useMarkAllNotificationsRead(useNotificationsApi());
}

export function usePreferences() {
  return useNotificationPreferences(useNotificationsApi());
}

export function useUpdatePreferences() {
  return useUpdateNotificationPreferences(useNotificationsApi());
}

/** Owner notices open venue management; player notices open their reservations. */
const OWNER_TYPES: ReadonlySet<AppNotification['type']> = new Set([
  'booking.new',
  'booking.cancelled_by_player',
]);

export function notificationHref(notification: Pick<AppNotification, 'type'>): string {
  return OWNER_TYPES.has(notification.type) ? '/owner' : '/play';
}

/**
 * Title and detail line from `type` + `params` (the server sends no text).
 * The start time is shown in the venue's zone.
 */
export function notificationText(
  notification: Pick<AppNotification, 'type' | 'params'>,
  t: Translate,
  locale: string,
): { title: string; detail: string } {
  const { venueName = '', pitchName = '', startAt, timezone } = notification.params;
  const title = t(`notifications:types.${notification.type}`, { venueName });
  if (!startAt || Number.isNaN(new Date(startAt).getTime())) {
    return { title, detail: pitchName };
  }
  const zone = safeTimeZone(timezone);
  const when = `${formatLongDate(dateKeyInTimeZone(startAt, zone), locale)} · ${formatTime(
    startAt,
    zone,
    locale,
  )}`;
  return { title, detail: t('notifications:detail', { pitchName, when }) };
}

export type { AppNotification, NotificationPreference };
