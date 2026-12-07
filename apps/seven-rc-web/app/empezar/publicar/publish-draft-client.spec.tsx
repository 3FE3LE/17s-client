// @vitest-environment jsdom
import { OWNER_DRAFT_STORAGE_KEY } from '@17suit/module-seven-reservations-club';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  setRole: vi.fn(),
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
vi.mock('@17suit/module-seven-reservations-club/client', () => ({
  useSetCurrentUserRoleMutation: () => ({ mutateAsync: mocks.setRole }),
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
  mocks.setRole.mockResolvedValue({ id: 'u1', role: 'OWNER' });
  mocks.invalidate.mockResolvedValue(undefined);
  mocks.api.createVenue.mockResolvedValue({ id: 'venue-1' });
  mocks.api.createPitchForVenue.mockResolvedValue({ id: 'pitch-1' });
  mocks.api.configurePitchSlots.mockResolvedValue({});
  mocks.api.configurePitchPricing.mockResolvedValue({});
  mocks.api.updateVenueSettings.mockResolvedValue({ isPublished: true });
});

describe('PublishDraftClient', () => {
  it('sets the owner role, publishes the draft, clears it and opens the panel', async () => {
    window.localStorage.setItem(OWNER_DRAFT_STORAGE_KEY, JSON.stringify(DRAFT));
    render(<PublishDraftClient initialRole={null} />);

    await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/owner'));
    expect(mocks.setRole).toHaveBeenCalledWith('OWNER');
    expect(mocks.api.createVenue).toHaveBeenCalledTimes(1);
    expect(mocks.api.updateVenueSettings).toHaveBeenCalledWith('venue-1', {
      slug: 'canchas-el-golazo',
      isPublished: true,
    });
    expect(stored()).toBeNull();
  });

  it('keeps the owner role untouched when the account already has it', async () => {
    window.localStorage.setItem(OWNER_DRAFT_STORAGE_KEY, JSON.stringify(DRAFT));
    render(<PublishDraftClient initialRole="OWNER" />);

    await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/owner'));
    expect(mocks.setRole).not.toHaveBeenCalled();
  });

  it('on failure keeps what was created, and "try again" resumes without a second venue', async () => {
    window.localStorage.setItem(OWNER_DRAFT_STORAGE_KEY, JSON.stringify(DRAFT));
    mocks.api.configurePitchSlots.mockRejectedValueOnce(new Error('network'));
    render(<PublishDraftClient initialRole="OWNER" />);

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

  it('asks a player account before turning it into an owner', async () => {
    window.localStorage.setItem(OWNER_DRAFT_STORAGE_KEY, JSON.stringify(DRAFT));
    render(<PublishDraftClient initialRole="PLAYER" />);

    expect(screen.getByRole('heading', { name: 'Tu cuenta está como jugador' })).toBeTruthy();
    expect(mocks.api.createVenue).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Usarla como dueño y publicar' }));
    await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/owner'));
    expect(mocks.setRole).toHaveBeenCalledWith('OWNER');
  });

  it('without a draft offers to start one and creates nothing', async () => {
    render(<PublishDraftClient initialRole={null} />);

    expect(await screen.findByText('No hay ningún complejo esperando a publicarse.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Publicar un complejo' }).getAttribute('href')).toBe(
      '/empezar',
    );
    expect(mocks.setRole).not.toHaveBeenCalled();
    expect(mocks.api.createVenue).not.toHaveBeenCalled();
  });
});
