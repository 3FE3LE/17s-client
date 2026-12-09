'use client';

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import type { NotificationPage, NotificationPreference, NotificationsApi } from './notifications';

export const notificationKeys = {
  all: ['notifications'] as const,
  list: () => [...notificationKeys.all, 'list'] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
  preferences: () => [...notificationKeys.all, 'preferences'] as const,
};

/**
 * No WebSocket (design section 3): notices refresh when the tab or app regains
 * focus, and after the user's own actions.
 */
const FOCUS_REFRESH = {
  staleTime: 30_000,
  refetchOnWindowFocus: true,
  refetchOnMount: true,
} as const;

export interface NotificationQueryOptions {
  enabled?: boolean;
}

/** Newest first, 20 per page; `fetchNextPage` follows `nextCursor`. */
export function useNotifications(api: NotificationsApi, options: NotificationQueryOptions = {}) {
  return useInfiniteQuery<
    NotificationPage,
    Error,
    InfiniteData<NotificationPage, string | null>,
    ReturnType<typeof notificationKeys.list>,
    string | null
  >({
    queryKey: notificationKeys.list(),
    queryFn: ({ pageParam }) => api.list(pageParam),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: options.enabled ?? true,
    ...FOCUS_REFRESH,
  });
}

export function useUnreadCount(api: NotificationsApi, options: NotificationQueryOptions = {}) {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: () => api.unreadCount(),
    enabled: options.enabled ?? true,
    ...FOCUS_REFRESH,
  });
}

export function useMarkNotificationRead(api: NotificationsApi) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useMarkAllNotificationsRead(api: NotificationsApi) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useNotificationPreferences(
  api: NotificationsApi,
  options: NotificationQueryOptions = {},
) {
  return useQuery({
    queryKey: notificationKeys.preferences(),
    queryFn: () => api.preferences(),
    enabled: options.enabled ?? true,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateNotificationPreferences(api: NotificationsApi) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: NotificationPreference[]) => api.updatePreferences(changes),
    onSuccess: (preferences) =>
      queryClient.setQueryData(notificationKeys.preferences(), preferences),
  });
}
