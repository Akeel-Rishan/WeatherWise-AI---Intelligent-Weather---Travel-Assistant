import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { mergeHistoricalRows } from './historical.mapper.js';
import { getHistorical, historicalCache } from './historical.service.js';
import { archiveSchema, fetchArchive } from './providers/open-meteo-archive.provider.js';
import { fetchRecent, recentSchema } from './providers/open-meteo-recent.provider.js';

vi.mock('./providers/open-meteo-archive.provider.js', async (original) => ({
  ...(await original<typeof import('./providers/open-meteo-archive.provider.js')>()),
  fetchArchive: vi.fn(),
}));
vi.mock('./providers/open-meteo-recent.provider.js', async (original) => ({
  ...(await original<typeof import('./providers/open-meteo-recent.provider.js')>()),
  fetchRecent: vi.fn(),
}));

const readFixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./fixtures/colombo-${name}.json`, import.meta.url), 'utf8'));
const archive = archiveSchema.parse(readFixture('archive'));
const recent = recentSchema.parse(readFixture('recent'));
const archiveMock = vi.mocked(fetchArchive);
const recentMock = vi.mocked(fetchRecent);
const current = new Date('2026-12-19T05:00:00Z');
const now = () => current;
const base = { lat: 6.9271, lon: 79.8612, unit: 'celsius' } as const;
const oldRange = { ...base, startDate: '2026-12-01', endDate: '2026-12-10' };
const recentRange = { ...base, startDate: '2026-12-13', endDate: '2026-12-18' };
const crossingRange = { ...base, startDate: '2026-12-10', endDate: '2026-12-14' };

function deferred<T>() {
  let finish: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    finish = resolve;
  });
  return { promise, finish };
}

beforeEach(async () => {
  await historicalCache.clear();
  archiveMock.mockReset().mockResolvedValue(archive);
  recentMock.mockReset().mockResolvedValue(recent);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('maps real daily fixtures by date and tolerates shortened, null, missing and duplicate columns', () => {
  const archiveRows = mergeHistoricalRows(oldRange, oldRange.endDate, archive.daily, undefined);
  expect(archiveRows[0]).toMatchObject({
    date: '2026-12-01',
    weekday: 'Tue',
    temperatureMin: 24,
    precipitationSum: 0.3,
    sunrise: '2026-12-01T06:06',
    sunset: '2026-12-01T17:51',
    daylightHours: 11.7,
    origin: 'archive',
    provisional: false,
    condition: { code: 51, label: 'Light drizzle' },
  });
  const recentRows = mergeHistoricalRows(recentRange, '2026-12-12', undefined, recent.daily);
  expect(recentRows[0]).toMatchObject({
    date: '2026-12-13',
    temperatureMean: 26.2,
    origin: 'recent-model',
    provisional: true,
  });
  const gap = { startDate: '2026-12-01', endDate: '2026-12-03' };
  const sparse = mergeHistoricalRows(
    gap,
    gap.endDate,
    {
      time: ['2026-12-03', '2026-12-01', '2026-12-03', null],
      temperature_2m_mean: [25, null, 30],
      rain_sum: null,
    },
    undefined,
  );
  expect(
    sparse.map(({ date, temperatureMean, rainSum, condition }) => [
      date,
      temperatureMean,
      rainSum,
      condition.icon,
    ]),
  ).toEqual([
    ['2026-12-01', null, null, 'unknown'],
    ['2026-12-02', null, null, 'unknown'],
    ['2026-12-03', 25, null, 'unknown'],
  ]);
});

it('loads only the archive, shares the bundle across units and rounds temperature stats after conversion', async () => {
  const log = vi.spyOn(logger, 'debug');
  const c = await getHistorical(oldRange, now);
  const f = await getHistorical({ ...oldRange, lat: 6.929, unit: 'fahrenheit' }, now);
  expect(archiveMock).toHaveBeenCalledExactlyOnceWith(6.93, 79.86, {
    startDate: oldRange.startDate,
    endDate: oldRange.endDate,
  });
  expect(recentMock).not.toHaveBeenCalled();
  expect(c.stats.temperature).toMatchObject({
    min: { value: 24 },
    max: { value: 33.4 },
    mean: 27.1,
  });
  expect(f.stats.temperature).toMatchObject({
    min: { value: 75.2 },
    max: { value: 92.1 },
    mean: 80.7,
  });
  expect(f.daily[0]).toMatchObject({
    temperatureMax: 92.1,
    temperatureMin: 75.2,
    temperatureMean: 82.4,
    feelsLikeMax: 102.7,
    feelsLikeMin: 81,
    precipitationSum: 0.3,
    windSpeedMax: 17.6,
  });
  expect(f.stats.precipitation).toEqual(c.stats.precipitation);
  expect(f.location.requestedLatitude).toBe(6.929);
  expect(f.meta).toMatchObject({ cached: true, fetchedAt: c.meta.fetchedAt });
  expect(f.summary).toContain('average of 80.7°F');
  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ ttlMs: env.HISTORICAL_CACHE_TTL_MS }),
    expect.any(String),
  );
});

it('loads only enough recent days, excludes today and uses the one-hour cache lifetime', async () => {
  const log = vi.spyOn(logger, 'debug');
  const result = await getHistorical(recentRange, now);
  expect(archiveMock).not.toHaveBeenCalled();
  expect(recentMock).toHaveBeenCalledExactlyOnceWith(6.93, 79.86, 7);
  expect(result.daily.map(({ date }) => date)).toEqual(recent.daily.time.slice(2, 8));
  expect(result.daily.every((day) => day.provisional && day.origin === 'recent-model')).toBe(true);
  expect(result.meta.containsProvisionalData).toBe(true);
  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ ttlMs: env.HISTORICAL_RECENT_CACHE_TTL_MS }),
    expect.any(String),
  );
});

it('bypasses a fresh bundle on force refresh, then writes the replacement back to the cache', async () => {
  await getHistorical(oldRange, now);
  const refreshedAt = new Date('2026-12-19T05:01:00Z');
  const refresh = await getHistorical(oldRange, { forceRefresh: true, now: () => refreshedAt });
  expect(refresh.meta).toMatchObject({
    cached: false,
    stale: false,
    fetchedAt: refreshedAt.toISOString(),
  });
  expect(archiveMock).toHaveBeenCalledTimes(2);
  const again = await getHistorical(oldRange, now);
  expect(again.meta).toMatchObject({ cached: true, fetchedAt: refreshedAt.toISOString() });
  expect(archiveMock).toHaveBeenCalledTimes(2);

  archiveMock.mockRejectedValueOnce(AppError.upstream());
  await expect(getHistorical(oldRange, { forceRefresh: true, now })).rejects.toMatchObject({
    code: 'UPSTREAM_ERROR',
  });
  expect((await getHistorical(oldRange, now)).meta.fetchedAt).toBe(refreshedAt.toISOString());
});

it('coalesces ten mixed requests while archive and recent run in parallel', async () => {
  const archiveAtCutoff = {
    ...archive,
    daily: {
      time: ['2026-12-10', '2026-12-12'],
      temperature_2m_mean: [27.1, 27.5],
    },
  };
  const archiveWork = deferred<typeof archive>();
  const recentWork = deferred<typeof recent>();
  archiveMock.mockReturnValue(archiveWork.promise);
  recentMock.mockReturnValue(recentWork.promise);
  const requests = Array.from({ length: 10 }, () => getHistorical(crossingRange, now));
  await Promise.resolve();
  expect(archiveMock).toHaveBeenCalledExactlyOnceWith(6.93, 79.86, {
    startDate: '2026-12-10',
    endDate: '2026-12-12',
  });
  expect(recentMock).toHaveBeenCalledExactlyOnceWith(6.93, 79.86, 8);
  archiveWork.finish(archiveAtCutoff);
  recentWork.finish(recent);
  const results = await Promise.all(requests);
  for (const { daily, stats } of results) {
    expect(daily.map(({ date, origin }) => [date, origin])).toEqual([
      ['2026-12-10', 'archive'],
      ['2026-12-11', 'archive'],
      ['2026-12-12', 'archive'],
      ['2026-12-13', 'recent-model'],
      ['2026-12-14', 'recent-model'],
    ]);
    expect(stats.coverage).toEqual({ daysRequested: 5, daysWithData: 4, daysMissing: 1 });
  }
});

it('replaces a weather-null cutoff row only when a recent model row has weather for that date', async () => {
  archiveMock.mockResolvedValue({
    ...archive,
    daily: {
      time: ['2026-12-10', '2026-12-11', '2026-12-12'],
      temperature_2m_mean: [27.1, null, null],
      sunrise: ['2026-12-10T06:10', '2026-12-11T06:11', '2026-12-12T06:11'],
    },
  });
  const result = await getHistorical(crossingRange, now);
  expect(result.daily[1]).toMatchObject({
    date: '2026-12-11',
    origin: 'archive',
    temperatureMean: null,
  });
  expect(result.daily[2]).toMatchObject({
    date: '2026-12-12',
    origin: 'recent-model',
    provisional: true,
    temperatureMean: 27,
  });
  expect(result.daily).toHaveLength(5);
});

it('applies a local bound using different local calendar dates at the same instant', async () => {
  recentMock.mockResolvedValueOnce({
    ...recent,
    timezone: 'Pacific/Auckland',
    utc_offset_seconds: 46_800,
    current: { time: '2026-12-19T18:00' },
  });
  recentMock.mockResolvedValueOnce({
    ...recent,
    timezone: 'America/Los_Angeles',
    utc_offset_seconds: -28_800,
    current: { time: '2026-12-18T21:00' },
  });
  await expect(
    getHistorical({ ...recentRange, lat: -36.8485, lon: 174.7633 }, now),
  ).resolves.toMatchObject({
    range: { endDate: '2026-12-18' },
    location: { timezone: 'Pacific/Auckland' },
  });
  await expect(
    getHistorical({ ...recentRange, lat: 34.0522, lon: -118.2437 }, now),
  ).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
    message: "End date must be on or before 2026-12-17 (yesterday in this location's local time)",
    details: [{ path: 'endDate', source: 'query', message: expect.any(String) }],
  });
});

it('serves stale with the original fetch time and never stores failures for a cold key', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(current);
  const warm = await getHistorical(oldRange, now);
  vi.setSystemTime(new Date(current.getTime() + env.HISTORICAL_CACHE_TTL_MS + 1));
  archiveMock.mockRejectedValue(AppError.upstream());
  const stale = await getHistorical(oldRange, () => new Date());
  expect(stale.meta).toMatchObject({ cached: true, stale: true, fetchedAt: warm.meta.fetchedAt });
  const cold = { ...oldRange, lat: 7.5 };
  await expect(getHistorical(cold, now)).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
  archiveMock.mockRejectedValueOnce(new AppError('UPSTREAM_TIMEOUT', 'Timed out.'));
  await expect(getHistorical(cold, now)).rejects.toMatchObject({ code: 'UPSTREAM_TIMEOUT' });
  archiveMock.mockResolvedValueOnce(archive);
  await expect(getHistorical(cold, now)).resolves.toMatchObject({
    meta: { cached: false, stale: false },
  });
  expect(archiveMock).toHaveBeenCalledTimes(5);
});

it('returns but never caches a bundle with no weather even when sunrise is present', async () => {
  archiveMock.mockResolvedValue({
    ...archive,
    daily: { time: ['2026-12-01'], sunrise: ['2026-12-01T06:06'] },
  });
  for (let index = 0; index < 2; index++) {
    const result = await getHistorical(oldRange, now);
    expect(result.meta.cached).toBe(false);
    expect(result.stats.coverage).toEqual({ daysRequested: 10, daysWithData: 0, daysMissing: 10 });
  }
  expect(archiveMock).toHaveBeenCalledTimes(2);
});
