import { readFileSync } from 'node:fs';

import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { historicalResponse } from './historical.schemas.js';
import { historicalCache } from './historical.service.js';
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

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./fixtures/colombo-${name}.json`, import.meta.url), 'utf8'));
const app = createApp();
const path = '/api/weather/historical';
const valid = { lat: '6.9271', lon: '79.8612', startDate: '2026-12-01', endDate: '2026-12-10' };
let nextTestTime = Date.parse('2026-12-19T05:00:00Z');

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // The historical router shares its limiter across app instances in this process.
  vi.setSystemTime(nextTestTime);
  nextTestTime += 120_002;
  await historicalCache.clear();
  vi.mocked(fetchArchive)
    .mockReset()
    .mockResolvedValue(archiveSchema.parse(fixture('archive')));
  vi.mocked(fetchRecent)
    .mockReset()
    .mockResolvedValue(recentSchema.parse(fixture('recent')));
});
afterEach(() => vi.useRealTimers());

it('returns the Colombo envelope and cache headers', async () => {
  const first = await request(app)
    .get(path)
    .query(valid)
    .expect(200)
    .expect('Cache-Control', 'no-store')
    .expect('X-Cache', 'MISS');
  const second = await request(app).get(path).query(valid).expect(200).expect('X-Cache', 'HIT');
  const { data } = historicalResponse.parse(first.body);
  const hit = historicalResponse.parse(second.body).data;
  expect(data.daily).toHaveLength(10);
  expect(data.stats).toMatchObject({
    temperature: {
      min: { value: 24, date: '2026-12-01' },
      max: { value: 33.4, date: '2026-12-01' },
      mean: 27.1,
    },
    precipitation: {
      total: 46.9,
      rainyDays: 8,
      dryDays: 2,
      wettestDay: { date: '2026-12-03', value: 10 },
    },
  });
  expect(hit.meta).toMatchObject({ fetchedAt: data.meta.fetchedAt, cached: true, stale: false });
  expect(fetchArchive).toHaveBeenCalledOnce();
});

it.each([
  [{ startDate: '2026-12-11' }, 'startDate', 'on or before end date'],
  [{ startDate: '2026-02-30' }, 'startDate', 'valid YYYY-MM-DD'],
  [{ startDate: '1939-12-31' }, 'startDate', '1940-01-01'],
  [{ startDate: '2024-01-01', endDate: '2025-01-01' }, 'endDate', 'requested 367'],
  [{ endDate: '2026-12-22' }, 'endDate', 'cannot be in the future'],
  [{ endDate: 'tomorrow' }, 'endDate', 'valid YYYY-MM-DD'],
  [{ endDate: '' }, 'endDate', 'valid YYYY-MM-DD'],
  [{ lat: '91' }, 'lat', '90'],
  [{ lon: 'abc' }, 'lon', 'number'],
  [{ unit: 'kelvin' }, 'unit', 'celsius'],
] as const)('returns field details for invalid query %j', async (change, field, message) => {
  const response = await request(app)
    .get(path)
    .query({ ...valid, ...change })
    .expect(400)
    .expect('Cache-Control', 'no-store');
  expect(response.body).toMatchObject({
    success: false,
    error: {
      code: 'VALIDATION_ERROR',
      details: expect.arrayContaining([
        { path: field, message: expect.stringContaining(message), source: 'query' },
      ]),
    },
    requestId: response.headers['x-request-id'],
  });
  expect(fetchArchive).not.toHaveBeenCalled();
  expect(fetchRecent).not.toHaveBeenCalled();
});

it('requires both dates and explains the location’s local yesterday bound', async () => {
  const missing = await request(app).get(path).query({ lat: 6.9, lon: 79.9 }).expect(400);
  expect(missing.body.error.details.map(({ path: field }: { path: string }) => field)).toEqual([
    'startDate',
    'endDate',
  ]);
  const today = await request(app)
    .get(path)
    .query({ ...valid, startDate: '2026-12-18', endDate: '2026-12-19' })
    .expect(400);
  expect(today.body.error.message).toBe(
    "End date must be on or before 2026-12-18 (yesterday in this location's local time)",
  );
  expect(fetchRecent).toHaveBeenCalledOnce();
});

it('enforces a separate historical rate limit', async () => {
  vi.setSystemTime(Date.now() + 60_001);
  const isolated = createApp();
  for (let index = 0; index < env.HISTORICAL_RATE_LIMIT_MAX; index++) {
    await request(isolated).get(path).query(valid).expect(200);
  }
  const limited = await request(isolated)
    .get(path)
    .query(valid)
    .expect(429)
    .expect('Cache-Control', 'no-store');
  expect(limited.body).toMatchObject({ success: false, error: { code: 'RATE_LIMITED' } });
  await request(isolated).get('/api/health').expect(200);
});

it('registers the OpenAPI schemas and a three-day valid example', async () => {
  const { body } = await request(app).get('/api/docs.json').expect(200);
  for (const name of [
    'HistoricalWeatherResult',
    'HistoricalDailyRecord',
    'HistoricalStats',
    'HistoricalMeta',
  ]) {
    expect(body.components.schemas[name].type).toBe('object');
  }
  const operation = body.paths[path].get;
  expect(operation.parameters.map(({ name }: { name: string }) => name)).toEqual([
    'lat',
    'lon',
    'startDate',
    'endDate',
    'unit',
  ]);
  const example = operation.responses['200'].content['application/json'].schema.example;
  expect(historicalResponse.parse(example).data.daily).toHaveLength(3);
});
