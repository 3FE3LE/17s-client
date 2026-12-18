import { describe, expect, it } from 'vitest';

import { isStaticAssetPath } from './next';

describe('isStaticAssetPath', () => {
  it('treats files served from public/ as public', () => {
    for (const path of ['/logo-17suit@4x.svg', '/icon-17suit.png', '/favicon.ico', '/robots.txt']) {
      expect(isStaticAssetPath(path)).toBe(true);
    }
  });

  it('keeps pages and API routes protected', () => {
    for (const path of ['/owner', '/play', '/api/notifications', '/c/svg', '/owner/reports']) {
      expect(isStaticAssetPath(path)).toBe(false);
    }
  });
});
