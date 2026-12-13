// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OwnerViewNav, readViewParam, writeViewParam } from './owner-view-nav';

afterEach(() => {
  window.history.replaceState(null, '', '/owner');
});

describe('OwnerViewNav', () => {
  it('marks the current view and selects another without navigating', async () => {
    const onSelect = vi.fn();
    render(<OwnerViewNav view="today" onSelect={onSelect} />);

    const nav = screen.getByRole('navigation', { name: 'Secciones del panel' });
    expect(nav).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Hoy' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Canchas' }).getAttribute('aria-current')).toBeNull();

    await userEvent.click(screen.getByRole('link', { name: 'Ajustes' }));
    expect(onSelect).toHaveBeenCalledWith('setup');
  });
});

describe('view param', () => {
  it('round-trips through the URL and keeps other params', () => {
    window.history.replaceState(null, '', '/owner?venue=v1');
    writeViewParam('pitches');
    expect(window.location.search).toBe('?venue=v1&view=pitches');
    expect(readViewParam()).toBe('pitches');
  });

  it('ignores an unknown view', () => {
    window.history.replaceState(null, '', '/owner?view=admin');
    expect(readViewParam()).toBeNull();
  });
});
