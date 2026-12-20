import { readFileSync } from 'node:fs';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { aiTools } from '../ai/tools/index.js';
import { resultBytes } from '../ai/tools/registry.js';
import {
  fetchForecast,
  openMeteoForecastSchema,
} from '../weather/providers/open-meteo-forecast.provider.js';
import { weatherCache } from '../weather/weather.cache.js';
import { getWeekHourly } from '../weather/weather.service.js';
import { activityIds } from './activity-profiles.js';
import { catalogResponse, planResponse } from './plan.schemas.js';
import { createActivityPlanService } from './plan.service.js';

vi.mock('../weather/providers/open-meteo-forecast.provider.js', async (original) => ({
  ...(await original<typeof import('../weather/providers/open-meteo-forecast.provider.js')>()),
  fetchForecast: vi.fn(),
}));
const raw = openMeteoForecastSchema.parse(
  JSON.parse(readFileSync(new URL('../weather/fixtures/colombo.json', import.meta.url), 'utf8')),
);
const instant = new Date('2026-12-19T03:00:00Z');
const coords = { lat: 6.9271, lon: 79.8612 };
const params = { ...coords, activity: 'cricket' };
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(instant);
  await weatherCache.clear();
  vi.mocked(fetchForecast).mockReset().mockResolvedValue(raw);
});
afterEach(() => vi.useRealTimers());

it('returns the same plan score through both activity tools within the output budget', async () => {
  const context = {
    unit: 'fahrenheit' as const,
    locale: 'en' as const,
    now: () => instant,
    budget: { remaining: 6 },
    defaultLocation: { name: 'Colombo', latitude: coords.lat, longitude: coords.lon },
  };
  const args = { location: { query: 'here' }, activity: 'cricket' };
  const service = createActivityPlanService();
  const plan = await service.getActivityPlan({
    ...params,
    activity: 'cricket',
    unit: 'fahrenheit',
    outlook: false,
  });
  const day = await aiTools.execute('calculateActivityScore', args, context);
  expect(day).toMatchObject({
    ok: true,
    data: { score: plan.summary.score },
    meta: { units: { temperature: '°F' } },
  });
  const week = await aiTools.execute(
    'findBestTimeWindow',
    { ...args, when: 'next_7_days' },
    context,
  );
  expect(week).toMatchObject({
    ok: true,
    data: { days: expect.arrayContaining([expect.objectContaining({ date: plan.date })]) },
  });
  if (!week.ok) throw new Error(week.error.message);
  expect((week.data as { days: unknown[] }).days).toHaveLength(7);
  expect(resultBytes(day)).toBeLessThanOrEqual(env.AI_TOOL_OUTPUT_MAX_BYTES);
  expect(resultBytes(week)).toBeLessThanOrEqual(env.AI_TOOL_OUTPUT_MAX_BYTES);
  await expect(
    aiTools.execute('calculateActivityScore', { ...args, when: 'next_5_days' }, context),
  ).resolves.toMatchObject({
    ok: false,
    error: { code: 'INVALID_ARGUMENTS', message: 'Use findBestTimeWindow for several days' },
  });
  await expect(
    aiTools.execute('findBestTimeWindow', { ...args, activity: 'parachuting' }, context),
  ).resolves.toMatchObject({
    ok: false,
    error: { code: 'INVALID_ARGUMENTS' },
  });
  expect(fetchForecast).toHaveBeenCalledOnce();
});

it('documents catalog and plan and shares the weather cache across activities, units, and dates', async () => {
  const app = createApp();
  const catalog = await request(app)
    .get('/api/activities')
    .expect(200)
    .expect('Cache-Control', 'public, max-age=3600');
  expect(catalogResponse.parse(catalog.body.data).activities).toHaveLength(10);
  const first = await request(app)
    .get('/api/activities/plan')
    .query(params)
    .expect(200)
    .expect('Cache-Control', 'no-store');
  expect(planResponse.parse(first.body.data)).toMatchObject({
    date: '2026-12-19',
    meta: { cached: false },
    summary: { bestWindow: expect.any(Object) },
  });
  const week = await getWeekHourly(coords);
  expect(week.hourlyByDate['2026-12-19']).toHaveLength(24);
  expect(week.meta.units.temperature).toBe('°C');
  const service = createActivityPlanService();
  await Promise.all(
    activityIds.flatMap((activity) =>
      ['celsius', 'fahrenheit'].flatMap((unit) =>
        Array.from({ length: 7 }, (_, index) =>
          service.getActivityPlan({
            ...coords,
            activity,
            unit: unit as 'celsius' | 'fahrenheit',
            date: '2026-12-' + (19 + index),
            outlook: false,
          }),
        ),
      ),
    ),
  );
  expect(fetchForecast).toHaveBeenCalledOnce();
  const docs = await request(app).get('/api/docs.json').expect(200);
  expect(docs.body.paths).toHaveProperty('/api/activities');
  expect(docs.body.paths).toHaveProperty('/api/activities/plan');
});
it('validates date, conditions and unit before returning standard HTTP errors', async () => {
  const app = createApp();
  for (const invalid of [
    { lat: 91 },
    { activity: 'unknown' },
    { unit: 'kelvin' },
    { outlook: 'all' },
    { durationHours: 7 },
    { date: '2026-02-30' },
  ]) {
    const result = await request(app)
      .get('/api/activities/plan')
      .query({ ...params, ...invalid })
      .expect(400);
    expect(result.body.error.code).toBe('VALIDATION_ERROR');
  }
  expect(fetchForecast).not.toHaveBeenCalled();
  const date = await request(app)
    .get('/api/activities/plan')
    .query({ ...params, date: '2026-12-26' })
    .expect(400);
  expect(date.body.error.message).toBe(
    'Date must be between 2026-12-19 and 2026-12-25 for this location',
  );
  await weatherCache.clear();
  vi.mocked(fetchForecast).mockRejectedValueOnce(
    new AppError('UPSTREAM_ERROR', 'Weather unavailable'),
  );
  const unavailable = await request(app).get('/api/activities/plan').query(params).expect(502);
  expect(unavailable.body.error.code).toBe('UPSTREAM_ERROR');
});
it('propagates stale data and enforces the configured rate limit', async () => {
  const original = env.ACTIVITY_RATE_LIMIT_MAX;
  try {
    env.ACTIVITY_RATE_LIMIT_MAX = 2;
    const app = createApp();
    await request(app).get('/api/activities/plan').query(params).expect(200);
    vi.setSystemTime(Date.now() + env.WEATHER_CACHE_TTL_MS + 1);
    vi.mocked(fetchForecast).mockRejectedValueOnce(
      new AppError('UPSTREAM_ERROR', 'Weather unavailable'),
    );
    const stale = await request(app).get('/api/activities/plan').query(params).expect(200);
    expect(stale.body.data.meta.stale).toBe(true);
    // A separate app can exercise the fixed-window limiter independently of the clock advance.
    env.ACTIVITY_RATE_LIMIT_MAX = 1;
    const limited = createApp();
    await request(limited).get('/api/activities').expect(200);
    const response = await request(limited).get('/api/activities/plan').query(params).expect(429);
    expect(response.body.error.code).toBe('RATE_LIMITED');
  } finally {
    env.ACTIVITY_RATE_LIMIT_MAX = original;
  }
});
it('uses the location offset at the same instant for Auckland and Los Angeles', async () => {
  const service = createActivityPlanService({
    clock: () => instant,
    weather: vi.fn().mockImplementation(async ({ lat }: { lat: number }) => {
      const forecast = await getWeekHourly(coords);
      return {
        ...forecast,
        location: {
          ...forecast.location,
          timezone: lat < 0 ? 'Pacific/Auckland' : 'America/Los_Angeles',
          utcOffsetSeconds: lat < 0 ? 46800 : -28800,
        },
      };
    }),
  });
  const auckland = await service.getActivityPlan({
    ...params,
    activity: 'cricket',
    lat: -36.85,
    unit: 'celsius',
    outlook: false,
  });
  const la = await service.getActivityPlan({
    ...params,
    activity: 'cricket',
    lat: 34,
    unit: 'celsius',
    outlook: false,
  });
  expect(auckland.meta).toMatchObject({ localDate: '2026-12-19', localTime: '16:00' });
  expect(auckland.hours.find((row) => row.time === '15:00')?.ineligibleReason).toBe(
    'Already passed',
  );
  expect(la.meta).toMatchObject({ localDate: '2026-12-18', localTime: '19:00' });
});
