import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import {
  fetchForecast,
  openMeteoForecastSchema,
} from './providers/open-meteo-forecast.provider.js';
import { weatherCache } from './weather.cache.js';
import { getCurrent, getDaily, getHourly, getLocalClock, getOverview } from './weather.service.js';

vi.mock('./providers/open-meteo-forecast.provider.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./providers/open-meteo-forecast.provider.js')>()),
  fetchForecast: vi.fn(),
}));

const raw = openMeteoForecastSchema.parse(
  JSON.parse(readFileSync(new URL('./fixtures/colombo.json', import.meta.url), 'utf8')),
);
const point = { lat: 6.9271, lon: 79.8612, unit: 'celsius' } as const;
const request = { ...point, days: 5, hours: 24 };

beforeEach(async () => {
  await weatherCache.clear();
  vi.mocked(fetchForecast).mockReset();
  vi.mocked(fetchForecast).mockResolvedValue(raw);
});

afterEach(() => vi.useRealTimers());

it('shares one forecast across all projections and converts all temperature fields for °F', async () => {
  const metric = await getOverview(request);
  const imperial = await getOverview({ ...request, hours: 12, days: 3, unit: 'fahrenheit' });
  const current = await getCurrent(point);
  const hourly = await getHourly({ ...point, hours: 6 });
  const daily = await getDaily({ ...point, days: 2 });

  expect(fetchForecast).toHaveBeenCalledExactlyOnceWith(6.93, 79.86);
  expect(metric.meta.cached).toBe(false);
  for (const data of [imperial, current, hourly, daily]) {
    expect(data.meta.cached).toBe(true);
    expect(data.meta.fetchedAt).toBe(metric.meta.fetchedAt);
  }

  expect(imperial.meta.units).toEqual({ ...metric.meta.units, temperature: '°F' });
  expect(imperial.current).toMatchObject({
    temperature: 78.1,
    feelsLike: 83.5,
    pressure: metric.current.pressure,
    precipitation: metric.current.precipitation,
    wind: metric.current.wind,
  });
  expect(imperial.hourly).toHaveLength(12);
  expect(imperial.hourly[0]).toMatchObject({
    temperature: 78.1,
    feelsLike: 83.5,
    windSpeed: metric.hourly[0].windSpeed,
    precipitation: metric.hourly[0].precipitation,
  });
  expect(imperial.daily).toHaveLength(3);
  expect(imperial.daily[0]).toMatchObject({
    temperatureMax: 84.6,
    temperatureMin: 77,
    feelsLikeMax: 90.1,
    feelsLikeMin: 82,
    precipitationSum: metric.daily[0].precipitationSum,
    windSpeedMax: metric.daily[0].windSpeedMax,
  });
});

it('uses the rounded cell for caching and preserves the requested coordinates per caller', async () => {
  const first = await getCurrent(point);
  const nearby = await getCurrent({ ...point, lat: 6.93125, lon: 79.86234 });
  const next = await getCurrent({ ...point, lat: 6.941 });

  expect(fetchForecast).toHaveBeenCalledTimes(2);
  expect(fetchForecast).toHaveBeenNthCalledWith(1, 6.93, 79.86);
  expect(fetchForecast).toHaveBeenNthCalledWith(2, 6.94, 79.86);
  expect(nearby.location).toEqual({
    ...first.location,
    requestedLatitude: 6.9313,
    requestedLongitude: 79.8623,
  });
  expect(nearby.meta.cached).toBe(true);
  expect(next.meta.cached).toBe(false);
});

it('gets the local clock from the shared forecast bundle using the injected instant', async () => {
  const now = () => new Date('2026-12-19T03:00:00Z');
  await expect(
    getLocalClock(point.lat, point.lon, now, { cachedOnly: true }),
  ).resolves.toBeUndefined();
  expect(fetchForecast).not.toHaveBeenCalled();
  await getOverview(request);
  const clock = await getLocalClock(point.lat, point.lon, now);
  await expect(getLocalClock(point.lat, point.lon, now, { cachedOnly: true })).resolves.toEqual(
    clock,
  );
  expect(clock).toEqual({
    timezone: 'Asia/Colombo',
    utcOffsetSeconds: 19800,
    localDate: '2026-12-19',
    localTime: '08:30',
    weekday: 'Sat',
  });
  expect(fetchForecast).toHaveBeenCalledExactlyOnceWith(6.93, 79.86);
});

it('coalesces ten concurrent cold requests across endpoints into one provider call', async () => {
  const results = await Promise.all(
    Array.from({ length: 10 }, (_, index) =>
      index % 2 === 0 ? getOverview(request) : getCurrent(point),
    ),
  );
  expect(fetchForecast).toHaveBeenCalledOnce();
  expect(new Set(results.map(({ meta }) => meta.fetchedAt))).toHaveProperty('size', 1);
});

it('preserves fetchedAt when serving stale data and rejects after stale retention expires', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const start = Date.now();
  const fresh = await getOverview(request);
  vi.mocked(fetchForecast).mockRejectedValue(AppError.upstream());

  vi.setSystemTime(start + env.WEATHER_CACHE_TTL_MS + 1);
  const stale = await getCurrent(point);
  expect(stale.meta).toMatchObject({ stale: true, cached: true, fetchedAt: fresh.meta.fetchedAt });
  expect(stale.current).toEqual(fresh.current);

  vi.setSystemTime(start + env.WEATHER_CACHE_TTL_MS + env.WEATHER_STALE_MAX_MS + 1);
  await expect(getCurrent(point)).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
});

it('does not cache cold provider errors and preserves timeouts', async () => {
  vi.mocked(fetchForecast)
    .mockRejectedValueOnce(AppError.upstream())
    .mockRejectedValueOnce(new AppError('UPSTREAM_TIMEOUT', 'The upstream service timed out.'));

  await expect(getCurrent(point)).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
  await expect(getCurrent(point)).rejects.toMatchObject({ code: 'UPSTREAM_TIMEOUT' });
  expect((await getCurrent(point)).meta.cached).toBe(false);
  expect(fetchForecast).toHaveBeenCalledTimes(3);
});

it('returns all local hours for a chosen day and rejects dates beyond available hourly rows', async () => {
  const response = await getHourly({ ...point, hours: 1, date: '2026-12-20' });
  expect(response.hourly).toHaveLength(24);
  expect(response.hourly[0].time).toBe('2026-12-20T00:00');
  expect(response.hourly[23].time).toBe('2026-12-20T23:00');
  await expect(getHourly({ ...point, hours: 24, date: '2026-12-29' })).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
    message: 'Date must be between 2026-12-19 and 2026-12-20 for this location',
  });
  await expect(getHourly({ ...point, hours: 24, date: '2026-02-30' })).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
  });
  expect(fetchForecast).toHaveBeenCalledOnce();
});
