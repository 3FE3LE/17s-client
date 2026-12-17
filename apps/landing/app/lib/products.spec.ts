import { describe, expect, it } from 'vitest';

import { catalog, getProduct, getProductAppUrl, getProductForRedirect, products } from './products';

const fifteen = catalog.find((product) => product.slug === 'fifteen-account-check')!;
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

describe('landing catalog', () => {
  it('shows Seven first and One Plan Trip as up next, without Fifteen', () => {
    expect(products.map((product) => product.slug)).toEqual([
      'seven-reservations-club',
      'one-plan-trip',
      'for-your-closet',
      'five-barber-go',
    ]);
    expect(products.find((product) => product.upNext)?.slug).toBe('one-plan-trip');
    expect(getProduct('fifteen-account-check')).toBeUndefined();
  });

  it('still lets sign-in return to the hidden Fifteen app', () => {
    expect(getProductForRedirect('http://localhost:3015/inbox')?.slug).toBe(
      'fifteen-account-check',
    );
  });
});
