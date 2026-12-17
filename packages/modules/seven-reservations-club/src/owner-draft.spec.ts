import { describe, expect, it, vi } from 'vitest';

import {
  OWNER_DRAFT_STORAGE_KEY,
  createOwnerDraftStore,
  isOwnerDraftComplete,
  nextOwnerDraftStep,
  parseOwnerDraft,
  submitOwnerDraft,
  suggestVenueSlug,
  type CompleteOwnerDraft,
  type OwnerDraftApi,
  type OwnerDraftProgress,
} from './owner-draft';

const VENUE_ID = '3f2a9c1e-0000-4000-8000-000000000001';
const PITCH_ID = '3f2a9c1e-0000-4000-8000-000000000002';

function completeDraft(progress?: OwnerDraftProgress): CompleteOwnerDraft {
  return {
    version: 1,
    venue: { name: 'Canchas El Golazo', city: 'Medellín' },
    pitch: {
      name: 'Cancha 1',
      sportType: 'futbol-5',
      slotDurationMinutes: 60,
      basePriceMinor: 12000000,
    },
    hours: { days: [1, 2, 3, 4, 5, 5], openTime: '08:00', closeTime: '00:00' },
    ...(progress ? { progress } : {}),
  };
}

function fakeApi(overrides: Partial<OwnerDraftApi> = {}) {
  const api = {
    createVenue: vi.fn().mockResolvedValue({ id: VENUE_ID }),
    createPitchForVenue: vi.fn().mockResolvedValue({ id: PITCH_ID }),
    configurePitchSlots: vi.fn().mockResolvedValue({}),
    configurePitchPricing: vi.fn().mockResolvedValue({}),
    updateVenueSettings: vi.fn().mockResolvedValue({ isPublished: true }),
    ...overrides,
  };
  return api as typeof api & OwnerDraftApi;
}

describe('owner draft parsing', () => {
  it('drops unreadable JSON and other versions instead of throwing', () => {
    expect(parseOwnerDraft('{not json')).toBeNull();
    expect(parseOwnerDraft(JSON.stringify({ version: 2 }))).toBeNull();
    expect(parseOwnerDraft(null)).toBeNull();
  });

  it('keeps a partial draft and reports the next step', () => {
    const draft = parseOwnerDraft(
      JSON.stringify({ version: 1, venue: { name: 'El Golazo', city: 'Cali' } }),
    );
    expect(draft).not.toBeNull();
    expect(isOwnerDraftComplete(draft)).toBe(false);
    expect(nextOwnerDraftStep(draft)).toBe(2);
    expect(nextOwnerDraftStep(null)).toBe(1);
    expect(nextOwnerDraftStep(completeDraft())).toBe(4);
  });

  it('rejects closing before opening, but accepts midnight', () => {
    const draft = completeDraft();
    expect(isOwnerDraftComplete({ ...draft, hours: { ...draft.hours, closeTime: '07:00' } })).toBe(
      false,
    );
    expect(isOwnerDraftComplete(draft)).toBe(true);
  });

  it('rejects a zero price: the server would never publish it', () => {
    const draft = completeDraft();
    expect(isOwnerDraftComplete({ ...draft, pitch: { ...draft.pitch, basePriceMinor: 0 } })).toBe(
      false,
    );
  });
});

describe('createOwnerDraftStore', () => {
  it('round-trips through a sync storage under one key', async () => {
    const memory = new Map<string, string>();
    const store = createOwnerDraftStore({
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
      removeItem: (key) => void memory.delete(key),
    });
    await store.save(completeDraft());
    expect([...memory.keys()]).toEqual([OWNER_DRAFT_STORAGE_KEY]);
    expect(await store.load()).toEqual(completeDraft());
    await store.clear();
    expect(await store.load()).toBeNull();
  });
});

describe('suggestVenueSlug', () => {
  it('strips accents and symbols', () => {
    expect(suggestVenueSlug('  Canchas  Ñandú & Co. ')).toBe('canchas-nandu-co');
  });
});

describe('submitOwnerDraft', () => {
  it('creates venue, pitch, hours and price, then publishes with the name slug', async () => {
    const api = fakeApi();
    const saved: OwnerDraftProgress[] = [];

    const result = await submitOwnerDraft(api, completeDraft(), (progress) => {
      saved.push(progress);
    });

    expect(result).toEqual({ venueId: VENUE_ID, published: true });
    expect(api.createVenue).toHaveBeenCalledWith({
      name: 'Canchas El Golazo',
      location: 'Medellín',
    });
    expect(api.configurePitchSlots).toHaveBeenCalledWith(PITCH_ID, {
      slotDurationMinutes: 60,
      openingHours: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
        dayOfWeek,
        openTime: '08:00',
        closeTime: '00:00',
      })),
    });
    expect(api.configurePitchPricing).toHaveBeenCalledWith(PITCH_ID, {
      basePriceMinor: 12000000,
      rules: [],
    });
    expect(api.updateVenueSettings).toHaveBeenCalledWith(VENUE_ID, {
      slug: 'canchas-el-golazo',
      isPublished: true,
    });
    expect(saved.at(-1)).toEqual({
      venueId: VENUE_ID,
      pitchId: PITCH_ID,
      slotsDone: true,
      priceDone: true,
    });
  });

  it('resumes after a failure without creating a second venue or pitch', async () => {
    const api = fakeApi();

    await submitOwnerDraft(
      api,
      completeDraft({ venueId: VENUE_ID, pitchId: PITCH_ID, slotsDone: true }),
      () => undefined,
    );

    expect(api.createVenue).not.toHaveBeenCalled();
    expect(api.createPitchForVenue).not.toHaveBeenCalled();
    expect(api.configurePitchSlots).not.toHaveBeenCalled();
    expect(api.configurePitchPricing).toHaveBeenCalledTimes(1);
  });

  it('stops and keeps progress when a step fails, so the next attempt resumes', async () => {
    const api = fakeApi({
      configurePitchSlots: vi.fn().mockRejectedValue(new Error('network')),
    });
    const saved: OwnerDraftProgress[] = [];

    await expect(
      submitOwnerDraft(api, completeDraft(), (progress) => {
        saved.push(progress);
      }),
    ).rejects.toThrow('network');
    expect(saved.at(-1)).toEqual({ venueId: VENUE_ID, pitchId: PITCH_ID });
  });

  it('retries publishing with a suffixed slug, then leaves it unpublished', async () => {
    const taken = fakeApi({
      updateVenueSettings: vi
        .fn()
        .mockRejectedValueOnce(new Error('409'))
        .mockResolvedValueOnce({ isPublished: true }),
    });
    expect(await submitOwnerDraft(taken, completeDraft(), () => undefined)).toEqual({
      venueId: VENUE_ID,
      published: true,
    });
    expect(taken.updateVenueSettings).toHaveBeenLastCalledWith(VENUE_ID, {
      slug: 'canchas-el-golazo-3f2a',
      isPublished: true,
    });

    const blocked = fakeApi({
      updateVenueSettings: vi.fn().mockRejectedValue(new Error('not ready')),
    });
    expect(await submitOwnerDraft(blocked, completeDraft(), () => undefined)).toEqual({
      venueId: VENUE_ID,
      published: false,
    });
  });
});
