import { createSevenRcPublicApi } from '@17suit/module-seven-reservations-club';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { resolveApiBaseUrls } from './seven-rc-api';

/** No-account reads (`/7rc/public`): browsing before sign-up. */
function usePublicApi() {
  return useMemo(() => createSevenRcPublicApi({ apiBaseUrls: resolveApiBaseUrls() }), []);
}

const publicKey = (...parts: string[]) => ['seven-rc', 'public', ...parts] as const;

export function usePublicVenueSearch(term: string) {
  const api = usePublicApi();
  const query = term.trim();
  return useQuery({
    queryKey: publicKey('venues', query),
    queryFn: () => api.searchVenues(query),
    // The directory changes only when an owner publishes.
    staleTime: 60_000,
  });
}

export function usePublicVenue(slug: string | undefined) {
  const api = usePublicApi();
  return useQuery({
    queryKey: publicKey('venue', slug ?? ''),
    queryFn: () => api.getVenue(slug ?? ''),
    enabled: Boolean(slug),
  });
}

export function usePublicAvailability(slug: string | undefined, date: string | null) {
  const api = usePublicApi();
  return useQuery({
    queryKey: publicKey('availability', slug ?? '', date ?? ''),
    queryFn: () => api.getAvailability(slug ?? '', date ?? ''),
    enabled: Boolean(slug && date),
    // Availability changes with every booking.
    staleTime: 0,
  });
}
