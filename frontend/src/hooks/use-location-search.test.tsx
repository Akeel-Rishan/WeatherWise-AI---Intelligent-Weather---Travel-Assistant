import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { popularLocations } from '@/config/popular-locations';
import { searchLocations } from '@/lib/api/locations';
import { shouldRetryQuery } from '@/lib/query-client';
import { ApiError } from '@/types/api';

import { useDebouncedValue } from './use-debounced-value';
import { useLocationSearch } from './use-location-search';

vi.mock('@/lib/api/locations', () => ({ searchLocations: vi.fn() }));
const search = vi.mocked(searchLocations);
const colombo = {
  query: 'Colombo',
  results: [popularLocations[0]],
  count: 1,
  source: 'open-meteo',
  cached: false,
  stale: false,
} as const;
let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  client = new QueryClient({
    defaultOptions: { queries: { retry: shouldRetryQuery, retryDelay: 1000, gcTime: Infinity } },
  });
  search.mockReset();
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
});

it('debounces a generic value, keeping the last settled value while typing', async () => {
  const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), {
    initialProps: { value: 1 },
  });
  rerender({ value: 2 });
  await advance(200);
  rerender({ value: 3 });
  await advance(299);
  expect(result.current).toBe(1);
  await advance(1);
  expect(result.current).toBe(3);
});

it('waits for two characters and one 300 ms pause, then aborts a superseded request', async () => {
  search.mockImplementation(() => new Promise(() => undefined));
  const { rerender } = renderHook(({ value }) => useLocationSearch(value), {
    initialProps: { value: '' },
    wrapper: Wrapper,
  });
  rerender({ value: 'a' });
  await advance(350);
  expect(search).not.toHaveBeenCalled();
  rerender({ value: 'Co' });
  await advance(175);
  rerender({ value: '  Colombo  ' });
  await advance(299);
  expect(search).not.toHaveBeenCalled();
  await advance(1);
  expect(search).toHaveBeenCalledOnce();
  expect(search).toHaveBeenCalledWith('Colombo', {
    signal: expect.any(AbortSignal),
    autocomplete: true,
  });
  const signal = search.mock.calls[0][1]?.signal;
  expect(signal?.aborted).toBe(false);
  rerender({ value: 'Kandy' });
  expect(signal?.aborted).toBe(true);
  await advance(300);
  expect(search).toHaveBeenCalledTimes(2);
});

it('keeps past results while loading and does not retry a validation response', async () => {
  search.mockResolvedValueOnce({ ...colombo, results: [...colombo.results] });
  search.mockRejectedValueOnce(
    new ApiError({ code: 'VALIDATION_ERROR', message: 'Invalid query' }, 400),
  );
  const { result, rerender } = renderHook(({ value }) => useLocationSearch(value), {
    initialProps: { value: '' },
    wrapper: Wrapper,
  });
  rerender({ value: 'Colombo' });
  await advance(305);
  await advance(5);
  expect(result.current.results).toEqual(colombo.results);
  rerender({ value: '95, 200' });
  expect(result.current).toMatchObject({
    results: [...colombo.results],
    isFetching: true,
    isPrevious: true,
  });
  await advance(1_500);
  await advance(5);
  expect(result.current.isError).toBe(true);
  expect(search).toHaveBeenCalledTimes(2);
});

it('retries a transient error and retains a rate-limit error for the shared cooldown', async () => {
  search.mockRejectedValueOnce(
    new ApiError({ code: 'UPSTREAM_TIMEOUT', message: 'Timed out' }, 504),
  );
  search.mockRejectedValueOnce(
    new ApiError({ code: 'RATE_LIMITED', message: 'Rate limited' }, 429),
  );
  const { result } = renderHook(() => useLocationSearch('Colombo'), { wrapper: Wrapper });
  await advance(1_010);
  expect(search).toHaveBeenCalledTimes(2);
  expect(result.current.isError).toBe(true);
  await advance(10_000);
  expect(result.current).toMatchObject({ isError: true, error: { status: 429 } });
  expect(search).toHaveBeenCalledTimes(2);
});
