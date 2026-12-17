import { describe, expect, it } from 'vitest';

import { firstVisitLocale } from './first-visit-locale';

describe('firstVisitLocale', () => {
  it('sends a first-time Spanish browser to /es', () => {
    expect(firstVisitLocale(undefined, 'es-CO,es;q=0.9,en;q=0.8')).toBe('es');
  });

  it('keeps English for English browsers, crawlers and anyone who already chose', () => {
    expect(firstVisitLocale(undefined, 'en-US,en;q=0.9,es;q=0.5')).toBeNull();
    expect(firstVisitLocale(undefined, null)).toBeNull();
    expect(firstVisitLocale('en', 'es-CO,es;q=0.9')).toBeNull();
  });
});
