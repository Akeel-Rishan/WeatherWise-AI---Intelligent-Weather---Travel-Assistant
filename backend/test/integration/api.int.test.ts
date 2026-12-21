// Step 25 sections 6 and 11. Real HTTP, Postgres, providers, cache and export.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildTestApp } from '../helpers/app.js';
import { resetDb } from '../helpers/db.js';
import { TEST_NOW, withPinnedClock } from '../helpers/clock.js';
import { payloads } from '../fakes/fake-upstream.js';

let system: Awaited<ReturnType<typeof buildTestApp>>;
beforeAll(async () => {
  system = await buildTestApp();
});
afterAll(async () => {
  await system?.close();
});

const coordinates = { lat: 6.92714, lon: 79.86121 };
const history = '/api/history';
const draft = {
  location: {
    name: 'Colombo',
    admin1: 'Western Province',
    country: 'Sri Lanka',
    latitude: coordinates.lat,
    longitude: coordinates.lon,
  },
  startDate: '2026-12-01',
  endDate: '2026-12-03',
  notes: 'Morning field notes',
};

it('coalesces ten readings, rounds cells and shares the provider result across units', async () => {
  system.upstream.reset();
  await withPinnedClock(TEST_NOW, async () => {
    const replies = await Promise.all(
      Array.from({ length: 10 }, () =>
        system.request.get('/api/weather/overview').query(coordinates).expect(200),
      ),
    );
    expect(system.upstream.count('/v1/forecast')).toBe(1);
    expect(replies[0].body.data.current.temperature).toBe(payloads.forecast.current.temperature_2m);
    const calls = system.upstream.requests;
    expect(calls[0].query.get('latitude')).toBe('6.93');
    expect(calls[0].query.get('longitude')).toBe('79.86');
    const converted = await system.request
      .get('/api/weather/overview')
      .query({ ...coordinates, unit: 'fahrenheit' })
      .expect(200);
    expect(converted.headers['x-cache']).toBe('HIT');
    expect(converted.body.data.current.temperature).toBeCloseTo(
      payloads.forecast.current.temperature_2m * 1.8 + 32,
      1,
    );
    expect(system.upstream.count('/v1/forecast')).toBe(1);
  });
});

it('retries one upstream failure and preserves service readiness', async () => {
  system.upstream.reset();
  system.upstream.setScenario('/v1/forecast', {
    kind: 'sequence',
    items: [{ kind: 'status', code: 503 }, { kind: 'ok' }],
  });
  await withPinnedClock(TEST_NOW, async () => {
    await system.request.get('/api/weather/current').query({ lat: 8, lon: 81 }).expect(200);
  });
  expect(system.upstream.count('/v1/forecast')).toBe(2);
  await system.request.get('/api/health/ready').expect(200);
});

it('reports malformed upstream data with a generic error and recovers on the next call', async () => {
  system.upstream.reset();
  system.upstream.setScenario('/v1/forecast', {
    kind: 'sequence',
    items: [{ kind: 'malformed' }, { kind: 'ok' }],
  });
  await withPinnedClock(TEST_NOW, async () => {
    const failure = await system.request
      .get('/api/weather/overview')
      .query({ lat: 9, lon: 81 })
      .expect(502);
    expect(failure.body).toMatchObject({ success: false, error: { code: 'UPSTREAM_ERROR' } });
    expect(failure.text).not.toContain(system.upstream.origin);
    expect(failure.text).not.toContain('node_modules');
    await system.request.get('/api/weather/overview').query({ lat: 9, lon: 81 }).expect(200);
  });
  expect(system.upstream.count('/v1/forecast')).toBe(2);
});

it('times out a hung provider, serves stale data and then refreshes the same cell', async () => {
  system.upstream.reset();
  const { env } = await import('../../src/config/env.js');
  const timeout = env.UPSTREAM_TIMEOUT_MS;
  env.UPSTREAM_TIMEOUT_MS = 300;
  const target = { lat: 10, lon: 81 };
  try {
    await withPinnedClock(TEST_NOW, async () => {
      await system.request.get('/api/weather/current').query(target).expect(200);
    });
    const expired = new Date(Date.parse(TEST_NOW) + env.WEATHER_CACHE_TTL_MS + 1).toISOString();
    system.upstream.setScenario('/v1/forecast', {
      kind: 'sequence',
      items: [{ kind: 'hang' }, { kind: 'ok' }],
    });
    await withPinnedClock(expired, async () => {
      const stale = await system.request.get('/api/weather/current').query(target).expect(200);
      expect(stale.headers['x-cache']).toBe('STALE');
      await system.request
        .get('/api/weather/current')
        .query(target)
        .expect(200)
        .expect('x-cache', 'MISS');
    });
    expect(system.upstream.count('/v1/forecast')).toBe(3);
  } finally {
    env.UPSTREAM_TIMEOUT_MS = timeout;
  }
});

it('round-trips a real archive through Prisma, serves saved export during outage and deletes the record', async () => {
  await resetDb();
  system.upstream.reset();
  try {
    await withPinnedClock(TEST_NOW, async () => {
      const created = await system.request.post(history).send(draft).expect(201);
      const id = created.body.data.id as string;
      expect(created.headers.location).toBe(history + '/' + id);
      expect(created.body.data).toMatchObject({
        startDate: draft.startDate,
        endDate: draft.endDate,
        location: { latitude: 6.9271, longitude: 79.8612 },
      });
      expect(system.upstream.count('/v1/archive')).toBe(1);
      expect(system.upstream.requests[0].query.get('end_date')).toBe(draft.endDate);
      system.upstream.setScenario('/v1/archive', { kind: 'status', code: 503 });
      const fetched = await system.request.get(history + '/' + id).expect(200);
      expect(fetched.body.data.daily).toEqual(created.body.data.daily);
      const patch = await system.request
        .patch(history + '/' + id)
        .send({ notes: 'Updated notes' })
        .expect(200);
      expect(patch.body.data.notes).toBe('Updated notes');
      const exported = await system.request
        .get(history + '/' + id + '/export')
        .query({ format: 'json' })
        .expect(200);
      expect(exported.body.daily).toEqual(fetched.body.data.daily);
      expect(exported.headers['cache-control']).toBe('no-store');
      expect(exported.headers['content-disposition']).toContain('attachment');
      expect(system.upstream.count('/v1/archive')).toBe(1);
      await system.request.delete(history + '/' + id).expect(200);
      await system.request.get(history + '/' + id).expect(404);
    });
  } finally {
    await resetDb();
  }
});

it('rejects an out-of-range coordinate before invoking the provider', async () => {
  system.upstream.reset();
  const response = await system.request
    .get('/api/weather/overview')
    .query({ lat: 91, lon: 0 })
    .set('x-request-id', 'contract-weather')
    .expect(400);
  expect(response.body).toMatchObject({
    success: false,
    requestId: 'contract-weather',
    error: { code: 'VALIDATION_ERROR' },
  });
  expect(system.upstream.requests).toHaveLength(0);
  expect(response.headers['x-powered-by']).toBeUndefined();
});
