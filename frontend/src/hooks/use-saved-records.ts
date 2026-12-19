'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { listSavedRecords } from '@/lib/api/history';
import type { ListParams } from '@/lib/history/list-params';
import { clampPage } from '@/lib/history/pagination';
import { mayRefetchWeather, shouldRetryQuery } from '@/lib/query-client';
import { historyKeys } from '@/lib/query-keys';
import type { SavedRecordsPage } from '@/types/history';

export function useSavedRecords(params: ListParams) {
  const query = useQuery({
    queryKey: historyKeys.list(params),
    queryFn: ({ signal }) => listSavedRecords(params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    refetchOnWindowFocus: (entry) => mayRefetchWeather(entry.state.error),
    retry: shouldRetryQuery,
  });
  const pagination = query.data?.pagination;
  const page = clampPage(params.page, pagination?.totalPages ?? 1);
  const redirectToPage =
    pagination && !query.isPlaceholderData && page !== params.page ? page : undefined;
  const [previous, setPrevious] = useState<SavedRecordsPage>();
  if (query.data && !query.isPlaceholderData && query.data !== previous) setPrevious(query.data);
  return {
    ...query,
    visibleData: query.data ?? (query.isError ? previous : undefined),
    redirectToPage,
  };
}
