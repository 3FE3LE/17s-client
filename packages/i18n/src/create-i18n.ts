import { createInstance, type i18n as I18nInstance } from 'i18next';

import { sharedResources, SHARED_NAMESPACES } from './catalogs';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from './locales';
import type { Resources } from './types';

export interface CreateI18nOptions {
  locale: Locale;
  /** Per-product catalogs, merged over the shared ones: `{ en: { reservations: {...} } }`. */
  resources?: Partial<Record<Locale, Record<string, object>>>;
}

/**
 * A value that ends in a period ("9:00 p. m.") placed before the sentence's own
 * period printed "p. m..". Exactly two dots collapse to one; an ellipsis
 * ("Guardando...") is left alone.
 */
export function collapseDoublePeriod(value: string): string {
  return value.replace(/(?<!\.)\.\.(?!\.)/g, '.');
}

/**
 * Builds an isolated i18next instance (one per request on the server, one per
 * app on the client). Synchronous: resources are bundled, no backend loader.
 */
export function createI18n({ locale, resources = {} }: CreateI18nOptions): I18nInstance {
  const merged: Resources = {};
  for (const lng of SUPPORTED_LOCALES) {
    merged[lng] = { ...sharedResources[lng], ...resources[lng] };
  }

  const instance = createInstance();
  instance.use({
    type: 'postProcessor',
    name: 'collapseDoublePeriod',
    process: (value: unknown) => (typeof value === 'string' ? collapseDoublePeriod(value) : value),
  });
  void instance.init({
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    supportedLngs: [...SUPPORTED_LOCALES],
    ns: [...SHARED_NAMESPACES, ...Object.keys(resources[DEFAULT_LOCALE] ?? {})],
    defaultNS: 'common',
    resources: merged,
    initAsync: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    postProcess: ['collapseDoublePeriod'],
  });
  return instance;
}
