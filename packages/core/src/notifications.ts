import type { ApiClient } from './api-client';
import type { ApiSchema } from './api-types';

/**
 * Notification center and channel preferences (workspace#126). Platform-wide:
 * any product shows the caller's own notices. Paths are relative to `/api`.
 */
export type AppNotification = ApiSchema<'NotificationResponseDto'>;
export type NotificationType = AppNotification['type'];
export type NotificationPage = ApiSchema<'NotificationPageResponseDto'>;
/** A change sent to the server. */
export type NotificationPreference = ApiSchema<'NotificationPreferenceDto'>;
/** A preference as the server reports it; `locked` ones are security notices, always on. */
export type NotificationPreferenceState = ApiSchema<'NotificationPreferenceStateDto'>;
export type NotificationChannel = NotificationPreference['channel'];
export type RegisterPushTokenInput = ApiSchema<'RegisterPushTokenDto'>;

export interface NotificationsApi {
  list(cursor?: string | null): Promise<NotificationPage>;
  unreadCount(): Promise<number>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
  preferences(): Promise<NotificationPreferenceState[]>;
  updatePreferences(changes: NotificationPreference[]): Promise<NotificationPreferenceState[]>;
  registerPushToken(input: RegisterPushTokenInput): Promise<void>;
  unregisterPushToken(token: string): Promise<void>;
}

export function createNotificationsApi(client: ApiClient): NotificationsApi {
  const noStore: RequestInit = { cache: 'no-store' };
  return {
    list: (cursor) =>
      client.request<NotificationPage>(
        cursor ? `/notifications?cursor=${encodeURIComponent(cursor)}` : '/notifications',
        noStore,
      ),
    unreadCount: async () =>
      (await client.request<{ count: number }>('/notifications/unread-count', noStore)).count,
    markRead: (id) =>
      client.request<void>(`/notifications/${encodeURIComponent(id)}/read`, {
        ...noStore,
        method: 'POST',
      }),
    markAllRead: () =>
      client.request<void>('/notifications/read-all', { ...noStore, method: 'POST' }),
    preferences: async () =>
      (
        await client.request<{ preferences: NotificationPreferenceState[] }>(
          '/notifications/preferences',
          noStore,
        )
      ).preferences,
    updatePreferences: async (changes) =>
      (
        await client.request<{ preferences: NotificationPreferenceState[] }>(
          '/notifications/preferences',
          { ...noStore, method: 'PUT', body: JSON.stringify({ preferences: changes }) },
        )
      ).preferences,
    registerPushToken: (input) =>
      client.request<void>('/notifications/push-tokens', {
        ...noStore,
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    unregisterPushToken: (token) =>
      client.request<void>(`/notifications/push-tokens/${encodeURIComponent(token)}`, {
        ...noStore,
        method: 'DELETE',
      }),
  };
}
