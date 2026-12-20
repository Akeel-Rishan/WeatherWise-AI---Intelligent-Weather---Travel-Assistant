'use client';
import { skipToken, useQuery } from '@tanstack/react-query';
import { getTripOverview } from '@/lib/api/trip';
import { tripKeys } from '@/lib/query-keys';
import { tripSignature } from '@/lib/trip/search-params';
import type { TripRequest } from '@/types/trip';
export function useTripOverview(input: TripRequest | null, planReady: boolean, online = true) {
  return useQuery({
    queryKey: tripKeys.overview(input ? tripSignature(input) : ''),
    queryFn:
      input && planReady && online ? ({ signal }) => getTripOverview(input, { signal }) : skipToken,
    staleTime: 30 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
