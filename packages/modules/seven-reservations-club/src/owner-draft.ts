import { z } from 'zod';

import type { SevenRcOwnerApi } from './sdk/seven-rc-api';

/**
 * Deferred sign-up for owners: an anonymous visitor builds a venue, one pitch and its
 * weekly hours on the device; the account is asked for only to publish. After sign-up
 * the draft is replayed through the existing owner API (`submitOwnerDraft`).
 *
 * The draft carries no user-facing text: form errors are i18n keys owned by each app.
 * Web stores it in localStorage, mobile in expo-secure-store (see `createOwnerDraftStore`).
 */

/** Bounds shared by the web and mobile wizard forms; they mirror the server DTOs. */
export const OWNER_DRAFT_LIMITS = {
  venueNameMin: 3,
  venueNameMax: 120,
  cityMin: 2,
  cityMax: 120,
  pitchNameMin: 2,
  pitchNameMax: 120,
  slotMinutesMin: 30,
  slotMinutesMax: 240,
} as const;

/** One key, valid in localStorage and in expo-secure-store (`[A-Za-z0-9._-]`). */
export const OWNER_DRAFT_STORAGE_KEY = '7rc.owner-draft.v1';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Server convention: a close time of 00:00 means midnight (end of the day). */
const MIDNIGHT = '00:00';
const L = OWNER_DRAFT_LIMITS;

const venueSchema = z.object({
  name: z.string().trim().min(L.venueNameMin).max(L.venueNameMax),
  city: z.string().trim().min(L.cityMin).max(L.cityMax),
});

const pitchSchema = z.object({
  name: z.string().trim().min(L.pitchNameMin).max(L.pitchNameMax),
  sportType: z.string().min(1),
  slotDurationMinutes: z.number().int().min(L.slotMinutesMin).max(L.slotMinutesMax),
  /** Price per slot in minor units; the server treats 0 as "not set" (not publishable). */
  basePriceMinor: z.number().int().positive(),
});

const hoursSchema = z
  .object({
    days: z.array(z.number().int().min(0).max(6)).min(1),
    openTime: z.string().regex(TIME),
    closeTime: z.string().regex(TIME),
  })
  .refine((hours) => hours.closeTime === MIDNIGHT || hours.closeTime > hours.openTime, {
    path: ['closeTime'],
  });

/** What already exists on the server, so a retry after a failure never duplicates it. */
const progressSchema = z.object({
  venueId: z.string().optional(),
  pitchId: z.string().optional(),
  slotsDone: z.boolean().optional(),
  priceDone: z.boolean().optional(),
});

const draftSchema = z.object({
  version: z.literal(1),
  venue: venueSchema.optional(),
  pitch: pitchSchema.optional(),
  hours: hoursSchema.optional(),
  progress: progressSchema.optional(),
});

export type OwnerDraftVenue = z.infer<typeof venueSchema>;
export type OwnerDraftPitch = z.infer<typeof pitchSchema>;
export type OwnerDraftHours = z.infer<typeof hoursSchema>;
export type OwnerDraftProgress = z.infer<typeof progressSchema>;
export type OwnerDraft = z.infer<typeof draftSchema>;
export type CompleteOwnerDraft = OwnerDraft & {
  venue: OwnerDraftVenue;
  pitch: OwnerDraftPitch;
  hours: OwnerDraftHours;
};

export function emptyOwnerDraft(): OwnerDraft {
  return { version: 1 };
}

/** Parses stored JSON; anything unreadable or from another version is dropped, never thrown. */
export function parseOwnerDraft(raw: unknown): OwnerDraft | null {
  let value = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  const parsed = draftSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function isOwnerDraftComplete(draft: OwnerDraft | null): draft is CompleteOwnerDraft {
  return Boolean(
    draft &&
    venueSchema.safeParse(draft.venue).success &&
    pitchSchema.safeParse(draft.pitch).success &&
    hoursSchema.safeParse(draft.hours).success,
  );
}

/** First wizard step still missing, 1-based (venue, pitch, hours); 4 = ready to preview. */
export function nextOwnerDraftStep(draft: OwnerDraft | null): 1 | 2 | 3 | 4 {
  if (!draft || !venueSchema.safeParse(draft.venue).success) return 1;
  if (!pitchSchema.safeParse(draft.pitch).success) return 2;
  if (!hoursSchema.safeParse(draft.hours).success) return 3;
  return 4;
}

/** Same rule as the server `VENUE_SLUG_PATTERN` (lowercase words joined by dashes, max 60). */
export const VENUE_SLUG_MAX = 60;

export function suggestVenueSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, VENUE_SLUG_MAX)
    .replace(/-+$/g, '');
}

/** Storage with the shape of localStorage or expo-secure-store; sync or async. */
export interface OwnerDraftStorage {
  getItem: (key: string) => string | null | Promise<string | null>;
  setItem: (key: string, value: string) => void | Promise<void>;
  removeItem: (key: string) => void | Promise<void>;
}

export interface OwnerDraftStore {
  load: () => Promise<OwnerDraft | null>;
  save: (draft: OwnerDraft) => Promise<void>;
  clear: () => Promise<void>;
}

export function createOwnerDraftStore(storage: OwnerDraftStorage): OwnerDraftStore {
  return {
    async load() {
      return parseOwnerDraft(await storage.getItem(OWNER_DRAFT_STORAGE_KEY));
    },
    async save(draft) {
      await storage.setItem(OWNER_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    },
    async clear() {
      await storage.removeItem(OWNER_DRAFT_STORAGE_KEY);
    },
  };
}

export type OwnerDraftApi = Pick<
  SevenRcOwnerApi,
  'createVenue' | 'createPitchForVenue' | 'configurePitchSlots' | 'configurePitchPricing'
> & {
  updateVenueSettings: (
    venueId: string,
    input: { slug: string; isPublished: boolean },
  ) => Promise<{ isPublished?: boolean | null }>;
};

export interface SubmitOwnerDraftResult {
  venueId: string;
  /** False when publishing failed (slug taken twice, readiness): the owner checklist finishes it. */
  published: boolean;
}

/**
 * Replays a complete draft through the owner API: venue, pitch, weekly hours, price, then
 * publish. `onProgress` must persist each step, so a retry resumes after the last one that
 * succeeded instead of creating a second venue. Publishing is best effort.
 */
export async function submitOwnerDraft(
  api: OwnerDraftApi,
  draft: CompleteOwnerDraft,
  onProgress: (progress: OwnerDraftProgress) => Promise<void> | void,
): Promise<SubmitOwnerDraftResult> {
  const progress: OwnerDraftProgress = { ...draft.progress };
  const step = async (patch: OwnerDraftProgress) => {
    Object.assign(progress, patch);
    await onProgress({ ...progress });
  };

  const venueId =
    progress.venueId ??
    (await api.createVenue({ name: draft.venue.name.trim(), location: draft.venue.city.trim() }))
      .id;
  if (!progress.venueId) await step({ venueId });

  const pitchId =
    progress.pitchId ??
    (
      await api.createPitchForVenue(venueId, {
        name: draft.pitch.name.trim(),
        sportType: draft.pitch.sportType,
        slotDurationMinutes: draft.pitch.slotDurationMinutes,
      })
    ).id;
  if (!progress.pitchId) await step({ pitchId });

  if (!progress.slotsDone) {
    await api.configurePitchSlots(pitchId, {
      slotDurationMinutes: draft.pitch.slotDurationMinutes,
      openingHours: [...new Set(draft.hours.days)].map((dayOfWeek) => ({
        dayOfWeek,
        openTime: draft.hours.openTime,
        closeTime: draft.hours.closeTime,
      })),
    });
    await step({ slotsDone: true });
  }

  if (!progress.priceDone) {
    await api.configurePitchPricing(pitchId, {
      basePriceMinor: draft.pitch.basePriceMinor,
      rules: [],
    });
    await step({ priceDone: true });
  }

  const slug = suggestVenueSlug(draft.venue.name);
  const candidates = slug
    ? [slug, `${slug.slice(0, VENUE_SLUG_MAX - 5)}-${venueId.replace(/-/g, '').slice(0, 4)}`]
    : [];
  for (const candidate of candidates) {
    try {
      const settings = await api.updateVenueSettings(venueId, {
        slug: candidate,
        isPublished: true,
      });
      return { venueId, published: settings.isPublished === true };
    } catch {
      // Slug taken or venue not ready: try the suffixed slug, then leave it to the checklist.
    }
  }
  return { venueId, published: false };
}
