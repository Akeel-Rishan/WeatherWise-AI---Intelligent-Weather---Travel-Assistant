import request from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { forecastFixture, tripInstant, syntheticForecast } from '../../../scripts/trip-fixtures.js';
import { weatherCache } from '../weather/weather.cache.js';
import { fetchForecast } from '../weather/providers/open-meteo-forecast.provider.js';
import { getActivityPlan } from '../activities/plan.service.js';
import { aiTools } from '../ai/tools/index.js';
import { resultBytes } from '../ai/tools/registry.js';
import { createMockProvider } from '../ai/llm/mock.provider.js';
import { createTripService } from './plan.service.js';
import { createTripOverviewService } from './overview/service.js';
import { tripBody, tripResponse } from './trip.schemas.js';

vi.mock('../weather/providers/open-meteo-forecast.provider.js', async (original) => ({
  ...(await original<typeof import('../weather/providers/open-meteo-forecast.provider.js')>()),
  fetchForecast: vi.fn(),
}));
const body = {
  destination: { name: 'Ella', latitude: 6.8667, longitude: 81.0466 },
  tripType: 'hiking_trip',
  startDate: '2026-12-20',
  days: 3,
};
const { latitude: lat, longitude: lon } = body.destination;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(tripInstant);
  await weatherCache.clear();
  vi.mocked(fetchForecast).mockReset().mockResolvedValue(forecastFixture);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it('loads one shared forecast for activity, travel window and plan requests', async () => {
  await getActivityPlan({ lat, lon, activity: 'hiking', unit: 'celsius', outlook: false });
  const app = createApp();
  const window = await request(app).get('/api/travel/window').query({ lat, lon }).expect(200);
  expect(window.body.data.dates).toHaveLength(7);
  const response = await request(app)
    .post('/api/travel/plan')
    .send(body)
    .expect(200)
    .expect('Cache-Control', 'no-store');
  expect(tripResponse.parse(response.body.data).days).toHaveLength(3);
  await request(app)
    .post('/api/travel/plan')
    .send({ ...body, unit: 'fahrenheit' })
    .expect(200);
  expect(fetchForecast).toHaveBeenCalledTimes(1);
  const spec = await request(app).get('/api/docs.json').expect(200);
  expect(Object.keys(spec.body.paths)).toEqual(
    expect.arrayContaining(['/api/travel/window', '/api/travel/plan', '/api/travel/plan/overview']),
  );
});
it.each([
  { extra: true },
  { tripType: 'unknown' },
  { when: 'today' },
  { preferences: ['unknown'] },
  { days: 8 },
  { startDate: '2026-12-18' },
  { destination: { ...body.destination, latitude: 91 } },
])('rejects invalid fields %j', async (changes) => {
  await request(createApp())
    .post('/api/travel/plan')
    .send({ ...body, ...changes })
    .expect(400);
});
it('propagates cold weather failures and keeps dev inspection gated', async () => {
  vi.mocked(fetchForecast).mockRejectedValue(AppError.upstream());
  const app = createApp();
  await request(app).post('/api/travel/plan').send(body).expect(502);
  await request(app).post('/api/travel/plan/overview').send(body).expect(502);
  const available = env.ENABLE_AI_DEV_ROUTES;
  try {
    env.ENABLE_AI_DEV_ROUTES = false;
    await request(createApp()).post('/api/ai/dev/trip-overview').send(body).expect(404);
  } finally {
    env.ENABLE_AI_DEV_ROUTES = available;
  }
});
it('applies the travel rate limit and provides an explicitly enabled dev inspection', async () => {
  const limit = env.TRIP_RATE_LIMIT_MAX;
  const enabled = env.ENABLE_AI_DEV_ROUTES;
  try {
    env.TRIP_RATE_LIMIT_MAX = 1;
    env.ENABLE_AI_DEV_ROUTES = true;
    const app = createApp();
    const inspected = await request(app)
      .post('/api/ai/dev/trip-overview')
      .send({ ...body, includeFacts: true, skipLlm: true, nowIso: tripInstant.toISOString() })
      .expect(200);
    expect(inspected.body.data).toMatchObject({
      mode: 'template',
      llmCalls: 0,
      prompt: { userMessage: expect.stringContaining('DATA') },
    });
    expect(inspected.body.data.prompt.userMessage).not.toMatch(/Ella|6\.8667|81\.0466/);
    await request(app).get('/api/travel/window').query({ lat, lon }).expect(200);
    const limited = await request(app).post('/api/travel/plan').send(body).expect(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
  } finally {
    env.TRIP_RATE_LIMIT_MAX = limit;
    env.ENABLE_AI_DEV_ROUTES = enabled;
  }
});
it('uses one seven-day tool result within budget, and returns the valid range on overflow', async () => {
  const context = {
    unit: 'fahrenheit' as const,
    locale: 'en' as const,
    now: () => tripInstant,
    budget: { remaining: 4 },
    defaultLocation: body.destination,
  };
  const input = {
    location: { query: 'here' },
    tripType: 'hiking_trip',
    activities: ['trekking', 'photography'],
  };
  const week = await aiTools.execute(
    'generateTravelRecommendations',
    { ...input, when: 'next_7_days', days: 2 },
    context,
  );
  expect(week).toMatchObject({ ok: true, data: { trip: { days: 7 }, unit: 'fahrenheit' } });
  expect(resultBytes(week)).toBeLessThanOrEqual(env.AI_TOOL_OUTPUT_MAX_BYTES);
  expect(
    await aiTools.execute('generateTravelRecommendations', { ...input, days: 7 }, context),
  ).toMatchObject({
    ok: false,
    error: { code: 'DATE_OUT_OF_RANGE', validRange: { from: '2026-12-19', to: '2026-12-25' } },
  });
  expect(fetchForecast).toHaveBeenCalledTimes(1);
});
it('keeps overview prompts location-free, corrects claims, coalesces and caches verified output', async () => {
  const plan = createTripService({
    weather: async () => syntheticForecast('perfect_mild'),
    clock: () => tripInstant,
  }).getTripPlan;
  const verified =
    'Keep the plans flexible and use the earlier hours for outdoor options when conditions are more comfortable. Keep a sheltered alternative in mind if the weather changes, and use the checklist to prepare for the conditions. Leave room for adjustments as the forecast evolves.';
  const provider = createMockProvider([
    {
      response: {
        text: 'Ella is your destination. Pack a warm jacket and visit Golden Valley Museum on Friday at 4 AM. Expect 99°C around noon. The forecast remains a planning estimate and you should check conditions before heading out.',
        toolCalls: [],
        finishReason: 'stop',
      },
    },
    { response: { text: verified, toolCalls: [], finishReason: 'stop' } },
  ]);
  const service = createTripOverviewService({
    plan,
    provider: () => provider,
    clock: () => tripInstant,
  });
  const args = tripBody.parse(body);
  const [first, ...followers] = await Promise.all(
    Array.from({ length: 10 }, () => service.inspect(args)),
  );
  for (const follower of followers) expect(first.response).toEqual(follower.response);
  expect(first.response).toMatchObject({ mode: 'ai', grounding: { status: 'verified' } });
  expect(provider.requests).toHaveLength(2);
  expect(JSON.stringify(provider.requests[0].messages)).not.toMatch(/Ella|6\.8667|81\.0466/);
  expect(provider.requests[1].toolMode).toBe('none');
  expect((await service.inspect(args)).cache).toBe('HIT');
  expect((await service.inspect(args, true)).response).toMatchObject({
    mode: 'template',
    degradedReason: 'disabled',
  });
});

it('bounds an overloaded overview without making the deterministic plan unavailable', async () => {
  const plan = createTripService({
    weather: async () => syntheticForecast('perfect_mild'),
    clock: () => tripInstant,
  }).getTripPlan;
  const args = tripBody.parse(body);
  const response = {
    text: 'Keep the plans flexible and use the earlier hours for outdoor options when conditions are more comfortable. Keep a sheltered alternative in mind if the weather changes, and use the checklist to prepare for the conditions. Leave room for adjustments as the forecast evolves.',
    toolCalls: [],
    finishReason: 'stop' as const,
  };
  let unblock = () => {};
  let admitted = () => {};
  const started = new Promise<void>((resolve) => {
    admitted = resolve;
  });
  const provider = createMockProvider(async () => {
    admitted();
    await new Promise<void>((resolve) => {
      unblock = resolve;
    });
    return response;
  });
  const service = createTripOverviewService({
    plan,
    provider: () => provider,
    config: { ...env, AI_SUMMARY_MAX_CONCURRENT: 1, AI_TRIP_OVERVIEW_MAX_GENERATIONS_PER_HOUR: 1 },
  });
  const pending = service.getTripOverview(args);
  await started;
  await expect(service.getTripOverview({ ...args, unit: 'fahrenheit' })).resolves.toMatchObject({
    mode: 'template',
    degradedReason: 'busy',
  });
  unblock();
  await expect(pending).resolves.toMatchObject({ mode: 'ai' });
  await expect(
    service.getTripOverview({ ...args, tripType: 'sightseeing' }),
  ).resolves.toMatchObject({ mode: 'template', degradedReason: 'budget' });
  expect(provider.requests).toHaveLength(1);
  await expect(plan(args)).resolves.toMatchObject({ trip: { days: 3 } });
});
