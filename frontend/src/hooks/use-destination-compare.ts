'use client';
import { skipToken, useQuery } from '@tanstack/react-query';
import { compareDestinations } from '@/lib/api/compare';
import { compareKeys } from '@/lib/query-keys';
import type { CompareRequest } from '@/types/compare';
import { ApiError } from '@/types/api';

export function useDestinationCompare(input: CompareRequest | null, online = true) {
  const ready =
    input &&
    input.destinations.length >= 2 &&
    input.activity &&
    (input.when || (input.startDate && input.endDate))
      ? input
      : null;
  return useQuery({
    queryKey: ready
      ? compareKeys.result(
          ready.destinations.map((d) => d.latitude.toFixed(4) + ':' + d.longitude.toFixed(4)),
          ready.activity,
          ready.when ?? ready.startDate + '..' + ready.endDate,
          ready.durationHours ?? 'default',
          ready.unit,
        )
      : compareKeys.idle(),
    queryFn: ready && online ? ({ signal }) => compareDestinations(ready, { signal }) : skipToken,
    staleTime: 5 * 60_000,
    enabled: Boolean(ready && online),
    refetchOnWindowFocus: false,
    retry: (count, error) =>
      count < 1 &&
      error instanceof ApiError &&
      (error.code === 'NETWORK_ERROR' || (error.status ?? 0) >= 500),
  });
}
