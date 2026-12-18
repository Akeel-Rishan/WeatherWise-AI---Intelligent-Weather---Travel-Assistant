import { readFileSync } from 'node:fs';

import { afterEach, expect, it, vi } from 'vitest';

import { env } from '../../../config/env.js';
import { logger } from '../../../utils/logger.js';
import { fetchForecast } from './open-meteo-forecast.provider.js';

const fixture: unknown = JSON.parse(
  readFileSync(new URL('../fixtures/colombo.json', import.meta.url), 'utf8'),
);

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('requests seven metric days, including current visibility and UV, and validates the response', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json(fixture));
  vi.stubGlobal('fetch', fetchMock);

  const forecast = await fetchForecast(6.93, 79.86);
  const url = new URL(String(fetchMock.mock.calls[0][0]));
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    latitude: '6.93',
    longitude: '79.86',
    timezone: 'auto',
    forecast_days: '7',
    temperature_unit: 'celsius',
    wind_speed_unit: 'kmh',
    precipitation_unit: 'mm',
    current: expect.stringContaining('visibility,uv_index'),
    hourly: expect.stringContaining('precipitation_probability'),
    daily: expect.stringContaining('daylight_duration'),
  });
  expect(forecast.current).toMatchObject({ visibility: 15_780, uv_index: 0 });
});

it('maps an upstream error body and sanitizes its diagnostic before logging', async () => {
  const warn = vi.spyOn(logger, 'warn');
  const reason = 'Bad cell 6.93 at https://provider.test?lon=79.86&token=private';
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ error: true, reason }, { status: 400 })),
  );

  await expect(fetchForecast(6.93, 79.86)).rejects.toMatchObject({
    code: 'UPSTREAM_ERROR',
    message: 'An upstream service failed to respond successfully.',
  });
  expect(warn).toHaveBeenCalledWith(
    { provider: 'open-meteo', reason: 'Bad cell [number] at [url]' },
    'Forecast provider rejected the request',
  );
});

it('rejects malformed upstream payloads with UPSTREAM_ERROR', async () => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(Response.json({ current: {} })));
  await expect(fetchForecast(6.93, 79.86)).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
});

it('preserves the shared HTTP client timeout envelope', async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    ),
  );

  const rejected = expect(fetchForecast(6.93, 79.86)).rejects.toMatchObject({
    code: 'UPSTREAM_TIMEOUT',
  });
  await vi.advanceTimersByTimeAsync(env.UPSTREAM_TIMEOUT_MS);
  await rejected;
});
