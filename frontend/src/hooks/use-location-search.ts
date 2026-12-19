'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { searchLocations } from '@/lib/api/locations';
import { normalizeLocationQuery } from '@/lib/format-location';
import { queryKeys } from '@/lib/query-keys';
import { isAborted } from '@/lib/errors';

import { useDebouncedValue } from './use-debounced-value';

type SearchOptions = { enabled?: boolean; submittedQuery?: string | null };
const debounceMs = 300;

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

  // Change the key immediately to abort superseded requests. Only fetch once typing settles.
  const search = useQuery({
    queryKey: submitted ? queryKeys.locations.submitted(key) : queryKeys.locations.search(key),
    queryFn: ({ signal }) => searchLocations(query, { signal, autocomplete: !submitted }),
    enabled: eligible && !waiting,
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });

  const isFetching = eligible && (waiting || search.isFetching);
  const isError = eligible && !waiting && search.isError && !isAborted(search.error);
  return {
    results: eligible ? (search.data?.results ?? []) : [],
    isFetching,
    isError,
    error: isError ? search.error : null,
    isEmpty: eligible && !isFetching && search.isSuccess && search.data.results.length === 0,
    isStale: eligible && !search.isPlaceholderData && Boolean(search.data?.stale),
    isPrevious: eligible && (waiting || search.isPlaceholderData),
    retry: search.refetch,
  };
}
