/**
 * Venue trust levels (server `domain/trust.ts`). Below identity verification a
 * venue takes no deposit, shows no payment details and is out of the directory.
 */
export type VenueTrustLevel = 'new' | 'identity_verified' | 'verified' | 'suspended';

/** Upcoming online bookings a `new` venue may hold (server NEW_VENUE_FUTURE_ONLINE_CAP). */
export const NEW_VENUE_ONLINE_CAP = 20;

export function venueTakesDeposits(level: VenueTrustLevel): boolean {
  return level === 'identity_verified' || level === 'verified';
}
