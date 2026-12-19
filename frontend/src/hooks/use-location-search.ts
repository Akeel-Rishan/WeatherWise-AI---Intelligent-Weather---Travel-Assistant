'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { searchLocations } from '@/lib/api/locations';
import { normalizeLocationQuery } from '@/lib/format-location';
import { queryKeys } from '@/lib/query-keys';
import { ApiError } from '@/types/api';

import { useDebouncedValue } from './use-debounced-value';

type SearchOptions = { enabled?: boolean; submittedQuery?: string | null };
const debounceMs = 300;
const rateLimitMs = 10_000;

export function useLocationSearch(
  input: string,
  { enabled = true, submittedQuery }: SearchOptions = {},
) {
  const query = normalizeLocationQuery(input);
  const key = query.toLowerCase();
  const debounced = useDebouncedValue(key, debounceMs);
  const eligible = enabled && key.length >= 2;
  const submitted = submittedQuery === key && key.length >= 3;
  const waiting = eligible && !submitted && key !== debounced;
  const [dismissedError, setDismissedError] = useState<Error | null>(null);

  // Change the key immediately to abort superseded requests. Only fetch once typing settles.
  const search = useQuery({
    queryKey: submitted ? queryKeys.locations.submitted(key) : queryKeys.locations.search(key),
    queryFn: ({ signal }) => searchLocations(query, { signal, autocomplete: !submitted }),
    enabled: eligible && !waiting,
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: (failures, error) =>
      failures < 1 &&
      error instanceof ApiError &&
      (error.code === 'NETWORK_ERROR' || (error.status ?? 0) >= 500),
  });
  const rateLimitError =
    search.error instanceof ApiError && search.error.status === 429 ? search.error : null;
  useEffect(() => {
    if (rateLimitError === null) return;
    const timer = setTimeout(() => setDismissedError(rateLimitError), rateLimitMs);
    return () => clearTimeout(timer);
  }, [rateLimitError]);

  const isFetching = eligible && (waiting || search.isFetching);
  const isError =
    eligible && !waiting && !isFetching && search.isError && search.error !== dismissedError;
  return {
    results: eligible ? (search.data?.results ?? []) : [],
    isFetching,
    isError,
    error: isError ? search.error : null,
    isEmpty: eligible && !isFetching && search.isSuccess && search.data.results.length === 0,
    isStale: eligible && !search.isPlaceholderData && Boolean(search.data?.stale),
    isPrevious: eligible && (waiting || search.isPlaceholderData),
    isRateLimitDismissed: eligible && rateLimitError !== null && rateLimitError === dismissedError,
    retry: search.refetch,
  };
}
