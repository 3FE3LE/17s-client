import { createOwnerDraftStore, type OwnerDraft } from '@17suit/module-seven-reservations-club';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { useCallback } from 'react';

/**
 * Owner wizard draft on the device (expo-secure-store; the draft is a few hundred bytes,
 * far below its 2 KB value limit). It outlives sign-up: the splash screen finds it and
 * opens /publish-draft once the account exists.
 */
export const ownerDraftStore = createOwnerDraftStore({
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  removeItem: (key) => SecureStore.deleteItemAsync(key),
});

export const OWNER_DRAFT_QUERY_KEY = ['seven-rc', 'owner-draft'] as const;

/** Stored draft (`undefined` while reading) and a writer that refreshes every reader. */
export function useOwnerDraft(): {
  draft: OwnerDraft | null | undefined;
  save: (draft: OwnerDraft) => Promise<void>;
  clear: () => Promise<void>;
} {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: OWNER_DRAFT_QUERY_KEY,
    queryFn: () => ownerDraftStore.load(),
    staleTime: Infinity,
  });
  const save = useCallback(
    async (draft: OwnerDraft) => {
      await ownerDraftStore.save(draft);
      queryClient.setQueryData(OWNER_DRAFT_QUERY_KEY, draft);
    },
    [queryClient],
  );
  const clear = useCallback(async () => {
    await ownerDraftStore.clear();
    queryClient.setQueryData(OWNER_DRAFT_QUERY_KEY, null);
  }, [queryClient]);
  return { draft: query.isPending ? undefined : (query.data ?? null), save, clear };
}
