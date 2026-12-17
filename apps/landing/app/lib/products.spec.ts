import { describe, expect, it } from 'vitest';

import { getProduct, getProductAppUrl } from './products';

const fifteen = getProduct('fifteen-account-check')!;
const seven = getProduct('seven-reservations-club')!;
const production = { NODE_ENV: 'production', VERCEL_ENV: 'production' };

describe('getProductAppUrl', () => {
  it('links no app that has no production deployment, in production', () => {
    expect(getProductAppUrl(fifteen, production)).toBeNull();
    expect(getProductAppUrl(seven, production)).toBe('https://seven-rc.17suit.com/');
  });

  it('still links it in development and when its origin is set explicitly', () => {
    expect(getProductAppUrl(fifteen, { NODE_ENV: 'development' })).toMatch(/^http:\/\/localhost:/);
    expect(
      getProductAppUrl(fifteen, {
        ...production,
        NEXT_PUBLIC_SITE_ORIGIN_FIFTEEN_AC: 'https://fifteen.example.com',
      }),
    ).toBe('https://fifteen.example.com/');
  });
});
