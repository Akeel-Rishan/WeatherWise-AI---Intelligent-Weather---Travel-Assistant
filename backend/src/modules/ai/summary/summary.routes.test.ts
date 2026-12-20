import { readFileSync } from 'node:fs';
import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/AppError.js';
import { overviewData } from '../../weather/weather.schemas.js';
import { summaryResponse } from './summary.schemas.js';

const { overview, queryRaw } = vi.hoisted(() => ({ overview: vi.fn(), queryRaw: vi.fn() }));
vi.mock('../../weather/weather.service.js', async (load) => ({
  ...(await load<typeof import('../../weather/weather.service.js')>()),
  getOverview: overview,
}));
vi.mock('../../../db/prisma.js', () => ({ prisma: { $queryRaw: queryRaw } }));
vi.mock('../llm/factory.js', () => ({
  getLlmProvider: () => ({
    name: 'unconfigured',
    model: null,
    isConfigured: () => false,
    generate: () => {
      throw Error('Unexpected provider call');
    },
  }),
}));
const sample = overviewData.parse(
  JSON.parse(
    readFileSync(
      new URL('../../../../../frontend/src/test/fixtures/weather/colombo.json', import.meta.url),
      'utf8',
    ),
  ).data,
);
beforeEach(() => {
  overview.mockReset().mockResolvedValue(sample);
  queryRaw.mockResolvedValue([{ result: 1 }]);
});
it('serves a template, cache headers and a documented standard envelope', async () => {
  const app = createApp();
  const path = '/api/ai/summary?lat=6.93&lon=79.86';
  const first = await request(app)
    .get(path)
    .expect(200)
    .expect('X-Cache', 'MISS')
    .expect('Cache-Control', 'no-store');
  expect(summaryResponse.parse(first.body.data)).toMatchObject({
    mode: 'template',
    degradedReason: 'ai_unavailable',
    basis: { unit: 'celsius' },
  });
  const second = await request(app).get(path).expect(200).expect('X-Cache', 'HIT');
  expect(second.body.data.generatedAt).toBe(first.body.data.generatedAt);
  const docs = await request(app).get('/api/docs.json').expect(200);
  expect(docs.body.paths['/api/ai/summary']).toBeDefined();
  expect(docs.body.paths['/api/ai/dev/summary']).toBeUndefined();
  await request(app).get('/api/health/ready').expect(200);
});
it.each(['lat=91&lon=1', 'lat=1&lon=abc', 'lat=1&lon=2&unit=kelvin'])(
  'validates %s before weather lookup',
  async (query) => {
    const result = await request(createApp())
      .get('/api/ai/summary?' + query)
      .expect(400);
    expect(result.body.error.code).toBe('VALIDATION_ERROR');
    expect(overview).not.toHaveBeenCalled();
  },
);
it('keeps weather errors as errors', async () => {
  overview.mockRejectedValueOnce(new AppError('UPSTREAM_ERROR', 'Weather offline'));
  const result = await request(createApp()).get('/api/ai/summary?lat=7&lon=80').expect(502);
  expect(result.body.error.code).toBe('UPSTREAM_ERROR');
});
it('enforces the summary limit and gates pinned requests in production', async () => {
  const prior = {
    max: env.SUMMARY_RATE_LIMIT_MAX,
    dev: env.ENABLE_AI_DEV_ROUTES,
    mode: env.NODE_ENV,
  };
  try {
    env.SUMMARY_RATE_LIMIT_MAX = 1;
    env.ENABLE_AI_DEV_ROUTES = true;
    env.NODE_ENV = 'test';
    const app = createApp();
    const body = {
      lat: 6.93,
      lon: 79.86,
      skipLlm: true,
      includeFacts: true,
      nowIso: '2026-12-19T01:00:00Z',
    };
    const result = await request(app).post('/api/ai/dev/summary').send(body).expect(200);
    expect(result.body.data).toMatchObject({
      period: 'morning',
      basis: { localTime: '06:30' },
      facts: { context: { period: 'morning' } },
    });
    const limited = await request(app).get('/api/ai/summary?lat=7&lon=80').expect(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
    env.NODE_ENV = 'production';
    await request(createApp()).post('/api/ai/dev/summary').send(body).expect(404);
    env.NODE_ENV = 'test';
    env.ENABLE_AI_DEV_ROUTES = false;
    await request(createApp()).post('/api/ai/dev/summary').send(body).expect(404);
  } finally {
    env.SUMMARY_RATE_LIMIT_MAX = prior.max;
    env.ENABLE_AI_DEV_ROUTES = prior.dev;
    env.NODE_ENV = prior.mode;
  }
});
