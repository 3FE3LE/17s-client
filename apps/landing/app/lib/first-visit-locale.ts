import { DEFAULT_LOCALE, parseAcceptLanguage, resolveLocale, type Locale } from '@17suit/i18n';

/**
 * Where an unprefixed marketing URL (`/`, `/contact`) should send a visitor, or null to
 * serve the English page. Only on a first visit: no saved choice and a browser that
 * prefers a supported locale other than English (a Spanish browser lands on `/es`).
 * Crawlers send no Accept-Language and keep the canonical English page; pages stay
 * static because the decision lives in the proxy, not in the page.
 */
export function firstVisitLocale(
  savedLocale: string | undefined,
  acceptLanguage: string | null,
): Locale | null {
  if (savedLocale) return null;
  const preferred = resolveLocale({
    profile: 'product',
    saved: null,
    detected: parseAcceptLanguage(acceptLanguage),
  });
  return preferred === DEFAULT_LOCALE ? null : preferred;
}
