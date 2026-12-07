import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { useCallback } from 'react';
import {
  PENDING_BOOKING_STORAGE_KEY,
  parsePendingBooking,
  type PendingBooking,
} from './pending-booking';

export const PENDING_BOOKING_QUERY_KEY = ['seven-rc', 'pending-booking'] as const;

/** Stored pick (`undefined` while reading) with save and clear that refresh every reader. */
export function usePendingBooking(): {
  pick: PendingBooking | null | undefined;
  save: (pick: PendingBooking) => Promise<void>;
  clear: () => Promise<void>;
} {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: PENDING_BOOKING_QUERY_KEY,
    queryFn: async () =>
      parsePendingBooking(await SecureStore.getItemAsync(PENDING_BOOKING_STORAGE_KEY), Date.now()),
    staleTime: Infinity,
  });
  const save = useCallback(
    async (pick: PendingBooking) => {
      await SecureStore.setItemAsync(PENDING_BOOKING_STORAGE_KEY, JSON.stringify(pick));
      queryClient.setQueryData(PENDING_BOOKING_QUERY_KEY, pick);
    },
    [queryClient],
  );
  const clear = useCallback(async () => {
    await SecureStore.deleteItemAsync(PENDING_BOOKING_STORAGE_KEY);
    queryClient.setQueryData(PENDING_BOOKING_QUERY_KEY, null);
  }, [queryClient]);
  return { pick: query.isPending ? undefined : (query.data ?? null), save, clear };
}
