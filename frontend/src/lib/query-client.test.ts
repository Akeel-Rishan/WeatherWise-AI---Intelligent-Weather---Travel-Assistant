import { afterEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/types/api';

import { createQueryClient, mayRefetchWeather, shouldRetryQuery } from './query-client';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it.each([
  ['NETWORK_ERROR', undefined, true],
  ['TIMEOUT', undefined, true],
  ['UPSTREAM_ERROR', 502, true],
  ['UPSTREAM_ERROR', 503, true],
  ['VALIDATION_ERROR', 400, false],
  ['RATE_LIMITED', 429, false],
  ['ABORTED', undefined, false],
  ['INVALID_RESPONSE', 200, false],
] as const)('sets the retry policy for %s (%s)', (code, status, retry) => {
  const error = new ApiError({ code, message: code }, status);
  expect(shouldRetryQuery(0, error)).toBe(retry);
  expect(shouldRetryQuery(2, error)).toBe(false);
});

it('applies jittered exponential backoff and caps retries centrally', async () => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.2);
  const client = createQueryClient();
  const error = new ApiError({ code: 'NETWORK_ERROR', message: 'Network' });
  const queryFn = vi.fn().mockRejectedValue(error);
  const settled = expect(client.fetchQuery({ queryKey: ['weather-test'], queryFn })).rejects.toBe(
    error,
  );
  await vi.advanceTimersByTimeAsync(1049);
  expect(queryFn).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(queryFn).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(2100);
  expect(queryFn).toHaveBeenCalledTimes(3);
  await settled;
  expect(client.getDefaultOptions().mutations?.retry).toBe(false);
  client.clear();
});

it('prevents automatic refresh before the rate-limit deadline', () => {
  vi.useFakeTimers();
  const error = new ApiError({ code: 'RATE_LIMITED', message: 'Wait', retryAfterSeconds: 5 }, 429);
  expect(mayRefetchWeather(error)).toBe(false);
  vi.advanceTimersByTime(5000);
  expect(mayRefetchWeather(error)).toBe(true);
});
