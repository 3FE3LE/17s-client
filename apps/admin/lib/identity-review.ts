import { z } from 'zod';

/** Same rule as the server's trust derivation: case, accents, punctuation and spacing do not count. */
export function normalizePersonName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function holderMatchesName(holder: string, legalName: string): boolean {
  const a = normalizePersonName(holder);
  return a.length > 0 && a === normalizePersonName(legalName);
}

export const IDENTITY_STATUSES = ['pending', 'verified', 'rejected'] as const;
export type ReviewTab = (typeof IDENTITY_STATUSES)[number];

export function parseTab(value: string | string[] | undefined): ReviewTab {
  return IDENTITY_STATUSES.find((status) => status === value) ?? 'pending';
}

export const REJECTION_REASONS = {
  could_not_reach: 'No contestó el WhatsApp',
  name_mismatch: 'El nombre no coincide con la cédula',
  document_not_shown: 'No mostró la cédula',
  other: 'Otro motivo',
} as const;

const LEGAL_NAME = /^[\p{L}][\p{L} .'-]*$/u;

/** Mirrors ApproveIdentityVerificationDto; an empty name keeps the one the owner typed. */
export const approveSchema = z.object({
  id: z.string().uuid(),
  legalName: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.string().min(3).max(120).regex(LEGAL_NAME).optional()),
});

export const rejectSchema = z.object({
  id: z.string().uuid(),
  reason: z.enum(['could_not_reach', 'name_mismatch', 'document_not_shown', 'other']),
});

export const approveHolderSchema = z.object({ venueId: z.string().uuid() });

/** wa.me wants the number without `+`. */
export function whatsappLink(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}`;
}
