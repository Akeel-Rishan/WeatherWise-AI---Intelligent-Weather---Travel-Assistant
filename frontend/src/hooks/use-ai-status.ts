'use client';
import { useQuery } from '@tanstack/react-query';
import { getAiStatus } from '@/lib/api/chat';
import { aiKeys } from '@/lib/query-keys';
import { ApiError } from '@/types/api';
export function useAiStatus({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: aiKeys.status(),
    queryFn: ({ signal }) => getAiStatus({ signal }),
    enabled,
    staleTime: 60_000,
    retry: (count, error) =>
      count < 1 && error instanceof ApiError && error.code === 'NETWORK_ERROR',
  });
}
