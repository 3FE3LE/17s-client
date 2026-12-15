import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeAuth {
  userId: string | null;
  getToken: () => Promise<string>;
}
const auth: FakeAuth = vi.hoisted(() => ({
  userId: 'user_1',
  getToken: () => Promise.resolve('jwt'),
}));
vi.mock('@/lib/server-auth', () => ({ getServerAuth: () => Promise.resolve(auth) }));
vi.mock('@17suit/core', () => ({ loadEnv: () => ({ API_BASE_URL: 'https://api.test/api' }) }));

import { proxyToBackend } from './backend-proxy';

function context(path?: string[]) {
  return { params: Promise.resolve(path ? { path } : {}) };
}

describe('proxyToBackend', () => {
  let fetchFn: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    auth.userId = 'user_1';
    fetchFn = vi.fn(() =>
      Promise.resolve(
        new Response('{"count":2}', { headers: { 'content-type': 'application/json' } }),
      ),
    );
    vi.stubGlobal('fetch', fetchFn);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forwards to the route group with the token and the query', async () => {
    const res = await proxyToBackend(
      new Request('https://web.test/api/notifications?cursor=abc'),
      context(),
      'notifications',
    );
    expect(res.status).toBe(200);
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.test/api/notifications?cursor=abc');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer jwt');
  });

  it('re-encodes path segments (push tokens carry brackets)', async () => {
    await proxyToBackend(
      new Request('https://web.test/x', { method: 'DELETE' }),
      context(['push-tokens', 'ExponentPushToken[a b]']),
      'notifications',
    );
    expect(fetchFn.mock.calls[0]?.[0]).toBe(
      'https://api.test/api/notifications/push-tokens/ExponentPushToken%5Ba%20b%5D',
    );
  });

  it('passes 204 through without a body', async () => {
    fetchFn.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const res = await proxyToBackend(
      new Request('https://web.test/x', { method: 'POST' }),
      context(['read-all']),
      'notifications',
    );
    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
  });

  it('rejects calls without a session and never reaches the API', async () => {
    auth.userId = null;
    const res = await proxyToBackend(new Request('https://web.test/x'), context(), 'notifications');
    expect(res.status).toBe(401);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
