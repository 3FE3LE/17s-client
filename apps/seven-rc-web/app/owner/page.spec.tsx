// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: nav.redirect,
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

const venues = vi.hoisted(() => ({
  value: { isPending: true, isSuccess: false, data: undefined },
}));
vi.mock('@/lib/owner-queries', async (importActual) => ({
  ...(await importActual<object>()),
  useOwnerVenuesQuery: () => venues.value,
}));

import OwnerPage from './page';

beforeEach(() => {
  nav.redirect.mockClear();
});

// "My venues" (header link to /owner): no role gate; with nothing to manage it opens the wizard.
describe('/owner page', () => {
  it('shows the loading state while the venues load', () => {
    venues.value = { isPending: true, isSuccess: false, data: undefined };
    render(<OwnerPage />);

    expect(screen.getByText('Cargando tu cuenta…')).toBeTruthy();
    expect(nav.redirect).not.toHaveBeenCalled();
  });

  it('sends an account with no venues to the setup wizard', () => {
    venues.value = { isPending: false, isSuccess: true, data: [] as never };
    expect(() => render(<OwnerPage />)).toThrow('NEXT_REDIRECT /start');
    expect(nav.redirect).toHaveBeenCalledWith('/start');
  });
});
