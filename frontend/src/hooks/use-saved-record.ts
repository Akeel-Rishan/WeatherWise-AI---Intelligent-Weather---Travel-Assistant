'use client';

import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

import { getSavedRecord } from '@/lib/api/history';
import { shouldRetryQuery } from '@/lib/query-client';
import { historyKeys } from '@/lib/query-keys';
import { ApiError } from '@/types/api';
import { savedRecordIdSchema, type SavedRecordsPage } from '@/types/history';

export function useSavedRecord(value: string) {
  const client = useQueryClient();
  const parsed = savedRecordIdSchema.safeParse(value);
  const id = parsed.success ? parsed.data.toLowerCase() : null;
  const query = useQuery({
    queryKey: historyKeys.detail(id ?? ''),
    queryFn: id ? ({ signal }) => getSavedRecord(id, { signal }) : skipToken,
    staleTime: 30_000,
    retry: shouldRetryQuery,
  });
  const notFound = !id || (query.error instanceof ApiError && query.error.status === 404);
  const summary =
    id && !query.data && !notFound
      ? client
          .getQueriesData<SavedRecordsPage>({ queryKey: historyKeys.lists })
          .flatMap(([, page]) => page?.items.filter((item) => item.id === id) ?? [])
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
      : undefined;
  return { ...query, summary, notFound };
}
