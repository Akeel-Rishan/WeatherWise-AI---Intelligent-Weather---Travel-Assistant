import { QueryClient } from '@tanstack/react-query';

import { isAborted } from '@/lib/errors';
import { ApiError } from '@/types/api';

export function shouldRetryQuery(failures: number, error: unknown) {
  if (failures >= 2 || isAborted(error) || !(error instanceof ApiError)) return false;
  if (error.status !== undefined) return error.status >= 500 && error.status < 600;
  return error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT';
}

export function queryRetryDelay(attempt: number) {
  return Math.min(1000 * 2 ** attempt, 30_000) * (1 + Math.random() * 0.25);
}

export function mayRefetchWeather(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 429) return true;
  return Date.now() >= error.receivedAt + (error.retryAfterSeconds ?? 15) * 1000;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        retryDelay: queryRetryDelay,
        networkMode: 'online',
        refetchOnReconnect: (query) => (mayRefetchWeather(query.state.error) ? 'always' : false),
        refetchOnWindowFocus: (query) => mayRefetchWeather(query.state.error),
        retryOnMount: false,
      },
      mutations: { retry: false },
    },
  });
}
