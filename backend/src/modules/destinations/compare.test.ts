import { readFileSync } from 'node:fs';
import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { AppError } from '../../utils/AppError.js';
import { getActivityPlan } from '../activities/plan.service.js';
import { activityProfiles } from '../activities/activity-profiles.js';
import { aiTools } from '../ai/tools/index.js';
import { resultBytes } from '../ai/tools/registry.js';
import { weatherCache } from '../weather/weather.cache.js';
import {
  fetchForecast,
  openMeteoForecastSchema,
} from '../weather/providers/open-meteo-forecast.provider.js';
import { compareResponse } from './compare.schemas.js';
import { createComparisonService } from './compare.service.js';
import { scoreTrip } from './scoring/trip-score.js';
import { resolveComparisonRange, validateComparisonRange } from './scoring/validate-range.js';
import { comparisonStrength, rankDestinations } from './scoring/rank.js';
import { comparisonHeadline } from './scoring/headline.js';
import { pairReasons } from './scoring/drivers.js';
import { collectTradeoffs } from './scoring/tradeoffs.js';
import { comparisonRows } from './scoring/rows.js';

vi.mock('../weather/providers/open-meteo-forecast.provider.js', async (original) => ({
  ...(await original<typeof import('../weather/providers/open-meteo-forecast.provider.js')>()),
  fetchForecast: vi.fn(),
}));
const raw = openMeteoForecastSchema.parse(
  JSON.parse(readFileSync(new URL('../weather/fixtures/colombo.json', import.meta.url), 'utf8')),
);
const instant = new Date('2026-12-19T03:00:00Z');
const places = [
  { name: 'Ella', latitude: 6.87, longitude: 81.05 },
  { name: 'Kandy', latitude: 7.29, longitude: 80.63 },
  { name: 'Nuwara Eliya', latitude: 6.95, longitude: 80.79 },
  { name: 'Colombo', latitude: 6.93, longitude: 79.86 },
  { name: 'Galle', latitude: 6.05, longitude: 80.22 },
];
const input = {
  destinations: places,
  activity: 'sightseeing' as const,
  when: 'next_3_days',
  unit: 'celsius' as const,
};
const weather = vi.mocked(fetchForecast);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(instant);
  await weatherCache.clear();
  weather.mockReset().mockResolvedValue(raw);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('weights the weakest scored day and discounts confidence for sparse coverage', () => {
  const days = (values: (number | null)[]) =>
    values.map((score) => ({ score, confidence: 'high' as const }));
  expect(scoreTrip(days([90, 80, 40]))).toEqual({
    tripScore: 61,
    confidence: 'high',
    coverage: { daysScored: 3, daysRequested: 3 },
  });
  expect(scoreTrip(days([90, null, 40])).tripScore).toBe(58);
  expect(scoreTrip(days([75, null, null]))).toMatchObject({ tripScore: 75, confidence: 'low' });
  expect(scoreTrip(days([null]))).toMatchObject({ tripScore: null, confidence: 'low' });
  expect(scoreTrip(days([72]))).toMatchObject({ tripScore: 72, confidence: 'high' });
});
it('resolves one date in the first location and validates the common window', () => {
  const auckland = { index: 0, name: 'Auckland', today: '2026-12-19' };
  const losAngeles = { index: 1, name: 'Los Angeles', today: '2026-12-18' };
  expect(resolveComparisonRange({ when: 'today' }, auckland.today).startDate).toBe('2026-12-19');
  expect(resolveComparisonRange({ when: 'today' }, losAngeles.today).startDate).toBe('2026-12-18');
  const valid = resolveComparisonRange({ when: 'today' }, auckland.today);
  expect(validateComparisonRange(valid, [auckland, losAngeles])).toEqual({
    from: '2026-12-19',
    to: '2026-12-24',
  });
  expect(() =>
    validateComparisonRange(resolveComparisonRange({ when: '2026-12-25' }, auckland.today), [
      auckland,
      losAngeles,
    ]),
  ).toThrow(
    'Date 2026-12-25 is outside the forecast window for Los Angeles (2026-12-18 to 2026-12-24).',
  );
  expect(() =>
    resolveComparisonRange({ startDate: '2026-12-19', endDate: '2026-12-26' }, auckland.today),
  ).toThrow('between one and seven');
  expect(() =>
    resolveComparisonRange({ startDate: '2026-12-25', endDate: '2026-12-19' }, auckland.today),
  ).toThrow('in order');
  expect([2, 3, 7, 8].map((n) => comparisonStrength(n, 3, 8))).toEqual([
    'tie',
    'slight',
    'slight',
    'clear',
  ]);
});
it('keeps rank stable and exposes both sides of weather drivers and trade-offs', async () => {
  const data = await createComparisonService()(input);
  const [first, second] = data.destinations;
  const a = {
    ...first,
    tripScore: 70,
    metrics: {
      ...first.metrics,
      rainChance: { ...first.metrics.rainChance, peak: 30 },
      temperature: { ...first.metrics.temperature, avg: 24 },
    },
    factorScores: { ...first.factorScores, rain: 90, temperature: 30 },
  };
  const b = {
    ...second,
    tripScore: 70,
    metrics: {
      ...second.metrics,
      rainChance: { ...second.metrics.rainChance, peak: 65 },
      temperature: { ...second.metrics.temperature, avg: 29 },
    },
    factorScores: { ...second.factorScores, rain: 40, temperature: 80 },
  };
  const weights = activityProfiles.sightseeing.weights;
  expect(rankDestinations([b, a]).map((d) => d.name)).toEqual([a.name, b.name]);
  expect(
    rankDestinations([
      {
        ...b,
        metrics: a.metrics,
        worstDay: { date: data.range.startDate, weekday: 'Sat', score: 0 },
      },
      a,
    ])[0].name,
  ).toBe(a.name);
  expect(
    rankDestinations([
      {
        ...b,
        metrics: a.metrics,
        worstDay: a.worstDay,
        coverage: { daysRequested: 3, daysScored: 1 },
      },
      a,
    ])[0].name,
  ).toBe(a.name);
  expect(rankDestinations([{ ...a, index: 4 }, a])[0].index).toBe(0);
  expect(pairReasons(a, b, weights, data.units)).toEqual([
    'Lower rain chance: peak 30% vs 65% in Kandy.',
  ]);
  expect(collectTradeoffs(a, [b], weights, data.units)).toEqual([
    { index: b.index, text: 'Kandy is warmer on average (29°C vs 24°C).' },
  ]);
  expect(
    pairReasons(
      { ...a, metrics: { ...a.metrics, rainChance: { ...a.metrics.rainChance, peak: null } } },
      b,
      weights,
      data.units,
    ),
  ).toEqual([]);
  const rows = comparisonRows([a, b], data.units);
  expect(rows.find((r) => r.id === 'temperature')?.bestIndexes).toEqual([b.index]);
  expect(rows.find((r) => r.id === 'rainChance')?.bestIndexes).toEqual([a.index]);
  expect(rows.find((r) => r.id === 'tripScore')?.bestIndexes).toEqual([a.index, b.index]);
  for (const [strength, words] of [
    ['tie', 'too close to call'],
    ['slight', 'slight edge'],
    ['clear', 'best choice'],
  ] as const)
    expect(
      comparisonHeadline(
        { ...a, officialWarningsReminder: true },
        b,
        strength,
        'Sightseeing',
        data.range,
        [a, { ...b, status: 'unavailable', name: 'Galle' }],
      ),
    ).toEqual(expect.stringContaining(words));
});
it('shares cached bundles across planner, units and profiles and bounds cold lookups', async () => {
  let inFlight = 0,
    maximum = 0;
  weather.mockImplementation(async () => {
    maximum = Math.max(maximum, ++inFlight);
    await new Promise((resolve) => setTimeout(resolve, 3));
    inFlight--;
    return raw;
  });
  const compare = createComparisonService();
  const cold = await compare(input);
  expect(weather).toHaveBeenCalledTimes(5);
  expect(maximum).toBe(3);
  expect(cold.destinations.map((d) => d.index)).toEqual([0, 1, 2, 3, 4]);
  const saved = await getActivityPlan({
    lat: places[0].latitude,
    lon: places[0].longitude,
    date: cold.range.startDate,
    activity: 'sightseeing',
    unit: 'celsius',
    outlook: false,
  });
  expect(cold.dayMatrix[0].cells[0].score).toBe(saved.summary.score);
  for (const activity of ['sightseeing', 'running', 'hiking'] as const) {
    const a = await compare({ ...input, activity });
    const b = await compare({ ...input, activity, unit: 'fahrenheit' });
    expect(b.ranking).toEqual(a.ranking);
    expect(b.destinations.map((d) => d.tripScore)).toEqual(a.destinations.map((d) => d.tripScore));
    expect(b.units.temperature).toBe('°F');
    expect(b.rows.find((row) => row.id === 'temperature')?.values[0].display).toContain('°F');
  }
  expect(weather).toHaveBeenCalledTimes(5);
});
it('ranks successful destinations, uses stale data when possible, and fails closed below two', async () => {
  const compare = createComparisonService();
  weather.mockImplementation(async (lat) => {
    if (lat === 6.87) throw AppError.upstream();
    return raw;
  });
  const small = { ...input, destinations: places.slice(0, 3) };
  const partial = await compare(small);
  expect(partial.ranking).toEqual([1, 2]);
  expect(partial.destinations.at(-1)).toMatchObject({
    index: 0,
    status: 'unavailable',
    tripScore: null,
    rank: null,
  });
  await weatherCache.clear();
  weather.mockResolvedValue(raw);
  await compare(small);
  vi.setSystemTime(instant.getTime() + env.WEATHER_CACHE_TTL_MS + 1);
  weather.mockRejectedValue(AppError.upstream());
  expect((await compare(small)).meta.anyStale).toBe(true);
  await weatherCache.clear();
  await expect(compare(small)).rejects.toMatchObject({ code: 'UPSTREAM_ERROR', statusCode: 502 });
});
it('validates HTTP bodies, hides private details from info logs, and rate limits', async () => {
  const log = vi.spyOn(logger, 'info');
  const app = createApp();
  const route = '/api/destinations/compare';
  const body = { ...input, destinations: places.slice(0, 3) };
  const response = await request(app)
    .post(route)
    .send(body)
    .expect(200)
    .expect('Cache-Control', 'no-store');
  expect(compareResponse.parse(response.body.data).winner?.strength).toBe('tie');
  expect(
    JSON.stringify(log.mock.calls.filter((call) => call[1] === 'Destination comparison completed')),
  ).not.toMatch(/Nuwara|81\.05|latitude|longitude/);
  const invalid = [
    { destinations: places.slice(0, 1) },
    { destinations: [...places, places[0]] },
    { when: null },
    { when: undefined },
    { startDate: '2026-12-19', endDate: '2026-12-20' },
    { activity: 'juggling' },
    { unit: 'kelvin' },
    { extra: true },
    { destinations: [{ ...places[0], latitude: 91 }, places[1]] },
    { destinations: [{ ...places[0], name: 'X'.repeat(121) }, places[1]] },
    { destinations: [places[0], { ...places[0], name: 'Ella Town', latitude: 6.8701 }] },
  ];
  for (const change of invalid)
    expect(
      (
        await request(app)
          .post(route)
          .send({ ...body, ...change })
          .expect(400)
      ).body.error.code,
    ).toBe('VALIDATION_ERROR');
  expect((await request(app).get('/api/docs.json').expect(200)).body.paths).toHaveProperty(route);
  const original = env.COMPARE_RATE_LIMIT_MAX;
  try {
    env.COMPARE_RATE_LIMIT_MAX = 1;
    const limited = createApp();
    await request(limited).post(route).send(body).expect(200);
    expect((await request(limited).post(route).send(body).expect(429)).body.error.code).toBe(
      'RATE_LIMITED',
    );
  } finally {
    env.COMPARE_RATE_LIMIT_MAX = original;
  }
});
it('runs the read-only tool with coordinates and the selected location within its byte budget', async () => {
  const ctx = {
    budget: { remaining: 6 },
    locale: 'en' as const,
    unit: 'celsius' as const,
    now: () => instant,
    defaultLocation: { name: 'Colombo', latitude: 6.93, longitude: 79.86 },
  };
  const reply = await aiTools.execute(
    'compareDestinations',
    { places: ['here', '6.05, 80.22'], when: 'next_3_days' },
    ctx,
  );
  expect(reply).toMatchObject({
    ok: true,
    data: { destinations: [{ rank: 1 }, { rank: 2 }], winner: { strength: 'tie' } },
  });
  expect(resultBytes(reply)).toBeLessThanOrEqual(env.AI_TOOL_OUTPUT_MAX_BYTES);
  await expect(
    aiTools.execute('compareDestinations', { places: ['here', '6.9301, 79.86'] }, ctx),
  ).resolves.toMatchObject({ error: { code: 'INVALID_ARGUMENTS' } });
  await expect(
    aiTools.execute(
      'compareDestinations',
      { places: ['here', '6.05, 80.22'] },
      { ...ctx, defaultLocation: undefined },
    ),
  ).resolves.toMatchObject({ error: { code: 'NEEDS_CLARIFICATION', ambiguousFor: 'here' } });
  await expect(
    aiTools.execute('compareDestinations', { places: Array(6).fill('here') }, ctx),
  ).resolves.toMatchObject({ error: { code: 'INVALID_ARGUMENTS' } });
});
