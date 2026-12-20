'use client';
import { skipToken, useQuery } from '@tanstack/react-query';
import { createTripPlan } from '@/lib/api/trip';
import { tripKeys } from '@/lib/query-keys';
import { tripSignature } from '@/lib/trip/search-params';
import { ApiError } from '@/types/api';
import type { TripRequest } from '@/types/trip';
export function useTripPlan(input: TripRequest | null, online = true) {
  const signature = input ? tripSignature(input) : '';
  return useQuery({
    queryKey: tripKeys.plan(signature),
    queryFn: input && online ? ({ signal }) => createTripPlan(input, { signal }) : skipToken,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: (count, error) =>
      count < 1 &&
      error instanceof ApiError &&
      (error.code === 'NETWORK_ERROR' || (error.status ?? 0) >= 500),
  });
}
