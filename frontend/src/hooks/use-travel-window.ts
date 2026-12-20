'use client';
import { skipToken, useQuery } from '@tanstack/react-query';
import { getTravelWindow } from '@/lib/api/trip';
import { tripKeys } from '@/lib/query-keys';
import type { ComparePlace } from '@/types/compare';
export function useTravelWindow(place: ComparePlace | null, online = true) {
  return useQuery({
    queryKey: place
      ? tripKeys.window(place.latitude.toFixed(2), place.longitude.toFixed(2))
      : tripKeys.window('', ''),
    queryFn:
      place && online
        ? ({ signal }) => getTravelWindow({ lat: place.latitude, lon: place.longitude }, { signal })
        : skipToken,
    staleTime: 30 * 60_000,
  });
}
