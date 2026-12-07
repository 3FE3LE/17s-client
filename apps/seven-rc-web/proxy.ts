import { createNextClerkMiddleware } from '@17suit/core/auth/next';
import { NextResponse } from 'next/server';
import { isFakeAuthEnabled } from '@/lib/fake-auth';

/** `/start` (owner wizard) is public; `/start/publish` is not: it needs the new account. */
export const PUBLIC_AUTH_BRIDGE_ROUTES = [
  '/',
  '/start',
  '/search',
  '/c/(.*)',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/forgot-password(.*)',
  '/sso-callback(.*)',
] as const;

const clerkProxy = createNextClerkMiddleware({
  publicRoutes: [...PUBLIC_AUTH_BRIDGE_ROUTES],
  signInUrl: '/sign-in',
  signUpUrl: '/sign-up',
});

/** E2E_FAKE_AUTH bypasses Clerk entirely (see lib/fake-auth.ts); impossible in production. */
export default function proxy(
  request: Parameters<typeof clerkProxy>[0],
  event: Parameters<typeof clerkProxy>[1],
) {
  if (isFakeAuthEnabled()) return NextResponse.next();
  return clerkProxy(request, event);
}

export const config = {
  // Static-looking paths (`/x.js`, `/x.png`) must run the middleware too: they can 404, and the
  // 404 page renders the root layout, whose ClerkProvider calls `auth()` and throws (500) without it.
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico).*)', '/(api|trpc)(.*)'],
};
