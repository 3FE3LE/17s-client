import { loadEnv } from '@17suit/core';
import { getServerAuth } from '@/lib/server-auth';
import { NextResponse } from 'next/server';

export interface ProxyContext {
  params: Promise<{ path?: string[] }>;
}

function normalizeApiBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, '');
  return trimmed.replace(/\/api$/, '');
}

/**
 * Forwards a browser request to the API with the caller's Clerk token.
 * `backendPrefix` is the server route group (`7rc`, `notifications`); the
 * browser never talks to the API directly and never holds a provider key.
 */
export async function proxyToBackend(
  request: Request,
  context: ProxyContext,
  backendPrefix: string,
): Promise<NextResponse> {
  const { userId, getToken } = await getServerAuth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const tokenTemplate = process.env.CLERK_JWT_TEMPLATE;
  const token = tokenTemplate ? await getToken({ template: tokenTemplate }) : await getToken();
  if (!token) {
    return NextResponse.json({ error: 'Missing Clerk token' }, { status: 401 });
  }

  const resolvedParams = await context.params;
  const path = Array.isArray(resolvedParams.path) ? resolvedParams.path : [];
  const apiBaseUrl = normalizeApiBaseUrl(loadEnv().API_BASE_URL);
  const incomingUrl = new URL(request.url);
  const targetPath = path.map(encodeURIComponent).join('/');
  const targetUrl = `${apiBaseUrl}/api/${backendPrefix}${targetPath ? `/${targetPath}` : ''}${incomingUrl.search}`;

  const headers = new Headers({
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  });

  const contentType = request.headers.get('content-type');
  if (contentType) {
    headers.set('Content-Type', contentType);
  }

  const init: RequestInit = {
    method: request.method,
    headers,
    cache: 'no-store',
  };

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const body = await request.text();
    if (body.length > 0) {
      init.body = body;
    }
  }

  const response = await fetch(targetUrl, init);
  // 204/304 must not carry a body: `new Response('', { status: 204 })` throws.
  if (response.status === 204 || response.status === 304) {
    return new NextResponse(null, { status: response.status });
  }
  const payload = await response.text();
  const responseType = response.headers.get('content-type') ?? 'application/json';

  return new NextResponse(payload, {
    status: response.status,
    headers: {
      'content-type': responseType,
    },
  });
}

/** Route handlers for every method, bound to one server route group. */
export function backendProxyHandlers(backendPrefix: string) {
  const handler = (request: Request, context: ProxyContext) =>
    proxyToBackend(request, context, backendPrefix);
  return { GET: handler, POST: handler, PUT: handler, PATCH: handler, DELETE: handler };
}
