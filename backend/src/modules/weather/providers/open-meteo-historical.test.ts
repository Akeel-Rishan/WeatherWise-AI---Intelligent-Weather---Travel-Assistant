import { readFileSync } from 'node:fs';

import { afterEach, expect, it, vi } from 'vitest';

import { env } from '../../../config/env.js';
import { logger } from '../../../utils/logger.js';
import { fetchArchive } from './open-meteo-archive.provider.js';
import { fetchRecent } from './open-meteo-recent.provider.js';

const range = { startDate: '2026-12-01', endDate: '2026-12-10' };
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../fixtures/colombo-${name}.json`, import.meta.url), 'utf8'));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('requests explicit ERA5 and recent forecast analysis with the observed metric daily fields', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(fixture('archive')))
    .mockResolvedValueOnce(Response.json(fixture('recent')));
  vi.stubGlobal('fetch', fetchMock);
  const archive = await fetchArchive(6.93, 79.86, range);
  const recent = await fetchRecent(6.93, 79.86, 8);
  const [archiveUrl, recentUrl] = fetchMock.mock.calls.map(([url]) => new URL(String(url)));
  expect(Object.fromEntries(archiveUrl.searchParams)).toMatchObject({
    models: 'era5',
    latitude: '6.93',
    longitude: '79.86',
    timezone: 'auto',
    start_date: range.startDate,
    end_date: range.endDate,
    temperature_unit: 'celsius',
    wind_speed_unit: 'kmh',
    precipitation_unit: 'mm',
  });
  const daily = archiveUrl.searchParams.get('daily');
  expect(daily?.split(',')).toHaveLength(15);
  expect(Object.fromEntries(recentUrl.searchParams)).toMatchObject({
    past_days: '8',
    forecast_days: '1',
    current: 'temperature_2m',
    daily,
  });
  expect(archive.daily.temperature_2m_min?.[0]).toBe(24);
  expect(recent.current.time).toMatch(/^2026-12-19T/);
});

it.each([400, 200])(
  'maps an upstream error with HTTP %s and sanitizes the reason',
  async (status) => {
    const warn = vi.spyOn(logger, 'warn');
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          Response.json(
            { error: true, reason: 'Invalid coordinate 6.93 at https://weather.test?token=secret' },
            { status },
          ),
        ),
    );
    await expect(fetchArchive(6.93, 79.86, range)).rejects.toMatchObject({
      code: 'UPSTREAM_ERROR',
      message: 'An upstream service failed to respond successfully.',
    });
    expect(warn).toHaveBeenCalledWith(
      { provider: 'open-meteo', reason: 'Invalid coordinate [number] at [url]' },
      'Historical weather provider rejected the request',
    );
  },
);

it('fails with a generic error on malformed payloads', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(Response.json({ daily: { time: 123 } })),
  );
  await expect(fetchRecent(6.93, 79.86, 8)).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
});

it('preserves upstream timeout classification', async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockImplementation(
        (_url, init) =>
          new Promise((_resolve, reject) =>
            init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
          ),
      ),
  );
  const result = expect(fetchArchive(6.93, 79.86, range)).rejects.toMatchObject({
    code: 'UPSTREAM_TIMEOUT',
  });
  await vi.advanceTimersByTimeAsync(env.UPSTREAM_TIMEOUT_MS);
  await result;
});
