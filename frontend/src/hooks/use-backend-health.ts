'use client';

import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { apiFetch } from '@/lib/api';
import { mayRefetchWeather } from '@/lib/query-client';
import { queryKeys } from '@/lib/query-keys';

const healthSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('weatherwise-api'),
  uptime: z.number().nonnegative(),
  timestamp: z.iso.datetime(),
});

export function useBackendHealth({
  pollFailures = false,
  enabled = true,
}: { pollFailures?: boolean; enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.backendHealth,
    queryFn: ({ signal }) => apiFetch('/api/health', healthSchema, signal),
    enabled,
    retry: false,
    refetchInterval: (query) =>
      mayRefetchWeather(query.state.error) && (pollFailures || query.state.status === 'success')
        ? 30_000
        : false,
  });
}
