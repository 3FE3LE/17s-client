import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSevenRcPublicApi } from './seven-rc-api';

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

const api = () => createSevenRcPublicApi({ apiBaseUrls: ['https://api.test'] });

describe('createSevenRcPublicApi', () => {
  it('searches the public directory without an Authorization header', async () => {
    fetchMock.mockResolvedValue(new Response('[]', { status: 200 }));

    await api().searchVenues('  la 70 ');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.test/7rc/public/venues?q=la%2070');
    expect(new Headers(init.headers).has('Authorization')).toBe(false);
  });

  it('lists everything when the term is blank, and reads venue and availability by slug', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response('{}', { status: 200 })));

    await api().searchVenues(' ');
    await api().getVenue('la 70');
    await api().getAvailability('la-70', '2026-12-07');

    expect(fetchMock.mock.calls.map(([url]) => url as string)).toEqual([
      'https://api.test/7rc/public/venues',
      'https://api.test/7rc/public/venues/la%2070',
      'https://api.test/7rc/public/venues/la-70/availability?date=2026-12-07',
    ]);
  });
});
