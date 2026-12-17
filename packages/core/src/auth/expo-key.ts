const CI_FALLBACK_KEY = ['pk', 'test', 'ZmFrZS5jbGVyay5hY2NvdW50cy5kZXYk'].join('_');

/**
 * Pick the Clerk publishable key. Callers must pass `process.env.EXPO_PUBLIC_*` as a
 * static member expression: Metro inlines only that form at bundle time, so reading it
 * through an alias (e.g. `globalThis.process.env`) leaves the key undefined in release builds.
 */
export function resolveExpoPublishableKey(
  publishableKey: string | undefined,
  ci: string | undefined,
): string | undefined {
  return publishableKey ?? (ci === 'true' ? CI_FALLBACK_KEY : undefined);
}
