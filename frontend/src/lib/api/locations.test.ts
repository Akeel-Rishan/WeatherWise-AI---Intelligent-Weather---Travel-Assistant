import { afterEach, expect, it, vi } from 'vitest';

import { popularLocations } from '@/config/popular-locations';
import { ApiError } from '@/types/api';

import { reverseGeocode, searchLocations } from './locations';

afterEach(() => vi.unstubAllGlobals());

it('validates and unwraps search and reverse payloads and forwards the abort signal', async () => {
  const [location] = popularLocations;
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(
      Response.json({
        success: true,
        data: {
          query: 'Colombo',
          results: [location],
          count: 1,
          source: 'open-meteo',
          cached: false,
          stale: true,
        },
      }),
    )
    .mockResolvedValueOnce(Response.json({ success: true, data: { location, cached: true } }));
  vi.stubGlobal('fetch', fetch);
  const signal = new AbortController().signal;
  await expect(searchLocations('Colombo', { signal, limit: 4 })).resolves.toMatchObject({
    results: [location],
    stale: true,
  });
  await expect(reverseGeocode(6.9271, 79.8612, { signal })).resolves.toEqual({
    location,
    cached: true,
  });
  const calls = fetch.mock.calls.map(([url, options]) => ({
    url: new URL(String(url)),
    signal: options?.signal,
  }));
  expect(calls[0].url.searchParams.get('autocomplete')).toBe('true');
  expect(calls[0].url.searchParams.get('limit')).toBe('4');
  expect(calls[1].url.searchParams.get('lat')).toBe('6.9271');
  expect(calls.every((call) => call.signal instanceof AbortSignal)).toBe(true);
});

it('reports a malformed API payload as an unexpected response', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ success: true, data: { results: [null] } })),
  );
  const result = reverseGeocode(0, 0);
  await expect(result).rejects.toBeInstanceOf(ApiError);
  await expect(result).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
    message: 'Unexpected response from server',
  });
});
