import request from 'supertest';
import { afterEach, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { env } from '../../config/env.js';
import { getLlmProvider } from './llm/factory.js';

const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));
vi.mock('../../db/prisma.js', () => ({ prisma: { $queryRaw: queryRaw } }));
vi.mock('./llm/factory.js', () => ({ getLlmProvider: vi.fn() }));
afterEach(() => vi.restoreAllMocks());

it.each(['gemini', 'mock', 'unconfigured'] as const)(
  'returns %s configuration without a generation or readiness dependency',
  async (name) => {
    const generate = vi.fn(() => {
      throw new Error('No AI network access');
    });
    vi.mocked(getLlmProvider).mockReturnValue({
      name,
      model: name === 'unconfigured' ? null : 'test-model',
      isConfigured: () => name !== 'unconfigured',
      generate,
    });
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    const app = createApp();
    const result = await request(app).get('/api/ai/status').expect(200);
    expect(result.body).toMatchObject({
      success: true,
      data: {
        provider: name,
        available: name !== 'unconfigured',
        tools: expect.arrayContaining(['getSavedWeather']),
      },
    });
    expect(result.body.data).not.toHaveProperty('key');
    expect(generate).not.toHaveBeenCalled();
    vi.mocked(getLlmProvider).mockImplementation(() => {
      throw new Error('AI factory unavailable');
    });
    await request(app).get('/api/health/ready').expect(200);
  },
);

it('gates development routes in production and omits them from OpenAPI', async () => {
  const enabled = env.ENABLE_AI_DEV_ROUTES;
  const prior = env.NODE_ENV;
  try {
    env.ENABLE_AI_DEV_ROUTES = false;
    await request(createApp()).get('/api/ai/dev/tools').expect(404);
    env.ENABLE_AI_DEV_ROUTES = true;
    env.NODE_ENV = 'production';
    await request(createApp())
      .post('/api/ai/dev/tools/getCurrentWeather')
      .send({ args: {} })
      .expect(404);
    env.NODE_ENV = 'test';
    const app = createApp();
    const list = await request(app).get('/api/ai/dev/tools').expect(200);
    expect(list.body.data.map((tool: { name: string }) => tool.name)).toEqual(
      expect.arrayContaining([
        'calculateActivityScore',
        'findBestTimeWindow',
        'compareDestinations',
        'generateTravelRecommendations',
      ]),
    );
    expect(list.body.data).toHaveLength(10);
    const result = await request(app)
      .post('/api/ai/dev/tools/getCurrentWeather')
      .send({ args: { location: { query: 'here' } } })
      .expect(200);
    expect(result.body).toMatchObject({ ok: false, error: { code: 'NEEDS_CLARIFICATION' } });
    const docs = await request(app).get('/api/docs.json').expect(200);
    expect(Object.keys(docs.body.paths)).toContain('/api/ai/status');
    expect(Object.keys(docs.body.paths).some((path) => path.includes('/ai/dev'))).toBe(false);
  } finally {
    env.NODE_ENV = prior;
    env.ENABLE_AI_DEV_ROUTES = enabled;
  }
});
