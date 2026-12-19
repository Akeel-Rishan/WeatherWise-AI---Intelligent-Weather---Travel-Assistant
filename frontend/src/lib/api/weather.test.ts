import { afterEach, expect, it, vi } from 'vitest';

import colomboResponse from '@/test/fixtures/weather/colombo.json';

import { getWeatherOverview } from './weather';

afterEach(() => vi.unstubAllGlobals());
const input = { lat: 6.9271, lon: 79.8612, unit: 'celsius', days: 5, hours: 24 } as const;

it('validates the captured forecast envelope and sends all parameters and the abort signal', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json(colomboResponse));
  vi.stubGlobal('fetch', fetch);
  const signal = new AbortController().signal;
  const data = await getWeatherOverview(input, { signal });
  expect(data.hourly).toHaveLength(24);
  expect(data.daily).toHaveLength(5);
  expect(data.current.temperature).toBe(colomboResponse.data.current.temperature);
  const [url, options] = fetch.mock.calls[0];
  expect(Object.fromEntries(new URL(String(url)).searchParams)).toEqual({
    lat: '6.9271',
    lon: '79.8612',
    unit: 'celsius',
    days: '5',
    hours: '24',
  });
  expect(options?.signal).toBeInstanceOf(AbortSignal);
});

it('maps a nonconforming weather payload to the shared API error', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        ...colomboResponse,
        data: {
          ...colomboResponse.data,
          current: { ...colomboResponse.data.current, humidity: undefined },
        },
      }),
    ),
  );
  await expect(getWeatherOverview(input)).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
    message: 'Unexpected response from server',
  });
});
