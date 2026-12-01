import { describe, expect, it, vi } from 'vitest';

vi.mock('@17suit/core/auth/next', () => ({ createNextClerkMiddleware: () => () => undefined }));

import { config } from '../proxy';

// Regression: paths that look like static files (`/x.js`, `/x.png`) used to skip the middleware.
// They can 404, and the 404 page renders the root layout, whose ClerkProvider calls `auth()`:
// without the middleware that throws and the page answers 500.
describe('proxy matcher', () => {
  const [pagePattern] = config.matcher;
  const matches = (path: string) => new RegExp(`^${pagePattern}$`).test(path);

  it.each(['/', '/owner', '/sign-in', '/x.js', '/x.png', '/x.html', '/robots.txt'])(
    'runs the middleware for %s',
    (path) => expect(matches(path)).toBe(true),
  );

  it.each(['/_next/static/chunks/a.js', '/_next/image', '/favicon.ico'])('skips %s', (path) =>
    expect(matches(path)).toBe(false),
  );
});
