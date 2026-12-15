// @vitest-environment jsdom
import { OWNER_DRAFT_STORAGE_KEY } from '@17suit/module-seven-reservations-club';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  invalidate: vi.fn(),
  api: {
    createVenue: vi.fn(),
    createPitchForVenue: vi.fn(),
    configurePitchSlots: vi.fn(),
    configurePitchPricing: vi.fn(),
    updateVenueSettings: vi.fn(),
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidate }),
}));
vi.mock('@/lib/owner-queries', () => ({ useOwnerApi: () => mocks.api }));

import { PublishDraftClient } from './publish-draft-client';

const DRAFT = {
  version: 1,
  venue: { name: 'Canchas El Golazo', city: 'Medellín' },
  pitch: {
    name: 'Cancha 1',
    sportType: 'futbol-5',
    slotDurationMinutes: 60,
    basePriceMinor: 12000000,
  },
  hours: { days: [1, 2, 3, 4, 5], openTime: '08:00', closeTime: '22:00' },
};

function stored() {
  const raw = window.localStorage.getItem(OWNER_DRAFT_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as { progress?: Record<string, unknown> }) : null;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
  mocks.invalidate.mockResolvedValue(undefined);
  mocks.api.createVenue.mockResolvedValue({ id: 'venue-1' });
  mocks.api.createPitchForVenue.mockResolvedValue({ id: 'pitch-1' });
  mocks.api.configurePitchSlots.mockResolvedValue({});
  mocks.api.configurePitchPricing.mockResolvedValue({});
  mocks.api.updateVenueSettings.mockResolvedValue({ isPublished: true });
});

describe('PublishDraftClient', () => {
  it('publishes the draft for any account, clears it and opens the panel', async () => {
    window.localStorage.setItem(OWNER_DRAFT_STORAGE_KEY, JSON.stringify(DRAFT));
    render(<PublishDraftClient />);

    await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/owner'));
    expect(mocks.api.createVenue).toHaveBeenCalledTimes(1);
    expect(mocks.api.updateVenueSettings).toHaveBeenCalledWith('venue-1', {
      slug: 'canchas-el-golazo',
      isPublished: true,
    });
    expect(stored()).toBeNull();
  });

  it('on failure keeps what was created, and "try again" resumes without a second venue', async () => {
    window.localStorage.setItem(OWNER_DRAFT_STORAGE_KEY, JSON.stringify(DRAFT));
    mocks.api.configurePitchSlots.mockRejectedValueOnce(new Error('network'));
    render(<PublishDraftClient />);

    expect(
      await screen.findByText(
        'No pudimos terminar de publicar. No se perdió nada: inténtalo de nuevo.',
      ),
    ).toBeTruthy();
    expect(stored()?.progress).toEqual({ venueId: 'venue-1', pitchId: 'pitch-1' });

    await userEvent.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/owner'));
    expect(mocks.api.createVenue).toHaveBeenCalledTimes(1);
    expect(mocks.api.createPitchForVenue).toHaveBeenCalledTimes(1);
  });

  it('never asks to switch the account to owner first', async () => {
    window.localStorage.setItem(OWNER_DRAFT_STORAGE_KEY, JSON.stringify(DRAFT));
    render(<PublishDraftClient />);

    expect(screen.queryByRole('heading', { name: 'Tu cuenta está como jugador' })).toBeNull();
    await vi.waitFor(() => expect(mocks.api.createVenue).toHaveBeenCalledTimes(1));
  });

  it('without a draft offers to start one and creates nothing', async () => {
    render(<PublishDraftClient />);

    expect(await screen.findByText('No hay ningún complejo esperando a publicarse.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Publicar un complejo' }).getAttribute('href')).toBe(
      '/start',
    );
    expect(mocks.api.createVenue).not.toHaveBeenCalled();
  });
});
