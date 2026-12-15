'use client';

import { ApiClient } from '@17suit/core';
import {
  createNotificationsApi,
  type AppNotification,
  type NotificationPreference,
  type NotificationPreferenceState,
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
  'payee.change_scheduled',
  'payee.change_applied',
  'identity.approved',
  'identity.rejected',
]);

/** Operator notices point at the admin review queue the server put in `link`. */
function adminLink(link: string | undefined): string | null {
  if (!link) return null;
  try {
    const url = new URL(link);
    return url.protocol === 'https:' || url.hostname === 'localhost' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function notificationHref(
  notification: Pick<AppNotification, 'type'> & { params?: AppNotification['params'] },
): string {
  if (notification.type === 'identity.review_requested') {
    return adminLink(notification.params?.link) ?? '/owner';
  }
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
  const { venueName = '', pitchName = '', startAt, timezone, effectiveAt } = notification.params;
  // A pending request is not a booking yet; a venue's first payment details were
  // added, not changed. i18next picks the `_request` / `_first` variant.
  const context =
    notification.type === 'booking.new' && notification.params.status === 'pending_confirmation'
      ? 'request'
      : notification.type === 'payee.change_applied' && notification.params.first === 'true'
        ? 'first'
        : undefined;
  const title = t(`notifications:types.${notification.type}`, {
    venueName,
    legalName: notification.params.legalName ?? '',
    context,
  });
  if (notification.type.startsWith('identity.')) {
    return { title, detail: t(`notifications:identityDetail.${notification.type.slice(9)}`) };
  }
  if (notification.type.startsWith('payee.')) {
    // Payment-details notices: when the change applies, in the venue's zone.
    const when = validInstant(effectiveAt) ? formatWhen(effectiveAt, timezone, locale) : '';
    return {
      title,
      detail: t(`notifications:payeeDetail.${notification.type.slice(6)}`, { when, context }),
    };
  }
  if (!validInstant(startAt)) {
    return { title, detail: pitchName };
  }
  return {
    title,
    detail: t('notifications:detail', { pitchName, when: formatWhen(startAt, timezone, locale) }),
  };
}

function validInstant(value: string | undefined): value is string {
  return Boolean(value) && !Number.isNaN(new Date(value as string).getTime());
}

function formatWhen(instant: string, timezone: string | undefined, locale: string): string {
  const zone = safeTimeZone(timezone);
  return `${formatLongDate(dateKeyInTimeZone(instant, zone), locale)} · ${formatTime(
    instant,
    zone,
    locale,
  )}`;
}

export type { AppNotification, NotificationPreference, NotificationPreferenceState };
