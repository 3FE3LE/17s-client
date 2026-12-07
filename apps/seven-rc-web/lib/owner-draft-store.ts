'use client';

import {
  OWNER_DRAFT_STORAGE_KEY,
  createOwnerDraftStore,
  parseOwnerDraft,
  type OwnerDraft,
  type OwnerDraftStore,
} from '@17suit/module-seven-reservations-club';
import { useMemo, useSyncExternalStore } from 'react';

/**
 * The wizard draft lives in localStorage on the seven-rc origin: it survives the round
 * trip to the landing sign-up, which returns to this same origin. Null on the server or
 * when storage is blocked (private mode); the wizard then keeps the draft in memory.
 */
export function getWebOwnerDraftStore(): OwnerDraftStore | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return createOwnerDraftStore(notifyingStorage(window.localStorage));
  } catch {
    return null;
  }
}

/** Where sign-up must come back to so the draft gets published. */
export const OWNER_DRAFT_PUBLISH_PATH = '/empezar/publicar';

const listeners = new Set<() => void>();
let memoryDraft: string | null = null;

function notify() {
  for (const listener of listeners) listener();
}

/** localStorage that tells this tab's subscribers about its own writes. */
function notifyingStorage(storage: Storage) {
  return {
    getItem: (key: string) => storage.getItem(key),
    setItem: (key: string, value: string) => {
      storage.setItem(key, value);
      notify();
    },
    removeItem: (key: string) => {
      storage.removeItem(key);
      notify();
    },
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab editing the same draft.
  const onStorage = (event: StorageEvent) => {
    if (event.key === OWNER_DRAFT_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function getSnapshot(): string | null {
  try {
    return window.localStorage.getItem(OWNER_DRAFT_STORAGE_KEY);
  } catch {
    return memoryDraft;
  }
}

/** Server render has no draft; `undefined` tells the wizard it has not read storage yet. */
const getServerSnapshot = () => undefined;

/**
 * Current draft (`undefined` until hydrated, `null` when there is none) and a writer that
 * falls back to memory when localStorage is unavailable.
 */
export function useWebOwnerDraft(): {
  draft: OwnerDraft | null | undefined;
  save: (draft: OwnerDraft) => Promise<void>;
} {
  const raw = useSyncExternalStore<string | null | undefined>(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const draft = useMemo(() => (raw === undefined ? undefined : parseOwnerDraft(raw)), [raw]);
  return {
    draft,
    save: async (next) => {
      const store = getWebOwnerDraftStore();
      if (store) {
        await store.save(next);
        return;
      }
      memoryDraft = JSON.stringify(next);
      notify();
    },
  };
}
