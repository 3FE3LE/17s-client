import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiClient } from './api-client';
import { createNotificationsApi } from './notifications';

function stubFetch(body: unknown, status = 200) {
  const fn = vi.fn(() =>
    Promise.resolve(
      status === 204
        ? new Response(null, { status })
        : new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
    ),
  );
  vi.stubGlobal('fetch', fn);
  return fn;
}

function call(fn: ReturnType<typeof stubFetch>) {
  const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
  return { url, init };
}

const api = createNotificationsApi(
  new ApiClient({ baseUrl: '/api', getAccessToken: () => 'token' }),
);

describe('createNotificationsApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('pages with the cursor and never caches', async () => {
    const fetchFn = stubFetch({ items: [], nextCursor: null });
    await api.list('a/b');
    const { url, init } = call(fetchFn);
    expect(url).toBe('/api/notifications?cursor=a%2Fb');
    expect(init.cache).toBe('no-store');
  });

  it('unwraps the unread count and the preferences', async () => {
    stubFetch({ count: 3 });
    expect(await api.unreadCount()).toBe(3);

    const preferences = [{ type: 'booking.new', channel: 'push', enabled: false }] as const;
    const fetchFn = stubFetch({ preferences });
    expect(await api.updatePreferences([...preferences])).toEqual(preferences);
    const { url, init } = call(fetchFn);
    expect(url).toBe('/api/notifications/preferences');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({ preferences });
  });

  it('URL-encodes the push token on sign-out', async () => {
    const fetchFn = stubFetch(null, 204);
    await api.unregisterPushToken('ExponentPushToken[abc]');
    const { url, init } = call(fetchFn);
    expect(url).toBe('/api/notifications/push-tokens/ExponentPushToken%5Babc%5D');
    expect(init.method).toBe('DELETE');
  });
});
