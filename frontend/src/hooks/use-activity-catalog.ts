'use client';
import { useQuery } from '@tanstack/react-query';
import { activityKeys } from '@/lib/query-keys';
import { getActivityCatalog } from '@/lib/api/activities';
export function useActivityCatalog() {
  return useQuery({
    queryKey: activityKeys.catalog(),
    queryFn: ({ signal }) => getActivityCatalog({ signal }),
    staleTime: 24 * 60 * 60_000,
  });
}
