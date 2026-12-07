const LEGACY_QUERY_KEYS = {
  fecha: 'date',
  turno: 'slot',
  conflicto: 'conflict',
  condiciones: 'conditions',
} as const;

/**
 * Links shared before the English rename used Spanish query names (`?fecha=&turno=`).
 * Returns the same page with English names, or null when the URL is already current.
 */
export function legacyQueryRedirect(
  slug: string,
  query: Record<string, string | string[] | undefined>,
): string | null {
  if (!Object.keys(LEGACY_QUERY_KEYS).some((key) => query[key] !== undefined)) return null;
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    const name = LEGACY_QUERY_KEYS[key as keyof typeof LEGACY_QUERY_KEYS] ?? key;
    if (next.has(name)) continue;
    next.set(name, Array.isArray(value) ? (value[0] ?? '') : value);
  }
  return `/c/${encodeURIComponent(slug)}?${next.toString()}`;
}
