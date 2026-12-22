import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createApp } from './app.js';
import { READINESS_TIMEOUT_MS } from './config/constants.js';
import { env } from './config/env.js';
import { getReadiness } from './modules/health/health.service.js';

const { queryRaw, isDraining } = vi.hoisted(() => ({ queryRaw: vi.fn(), isDraining: vi.fn() }));
vi.mock('./db/prisma.js', () => ({ prisma: { $queryRaw: queryRaw } }));
vi.mock('./lib/lifecycle.js', () => ({ isDraining }));

describe('WeatherWise API', () => {
  const app = createApp();

  beforeEach(() => {
    queryRaw.mockReset();
    isDraining.mockReturnValue(false);
  });

  it('returns the health status in the success envelope', async () => {
    const response = await request(app)
      .get('/api/health')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        service: 'weatherwise-api',
        uptime: expect.any(Number),
        timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.+Z$/),
        version: expect.any(String),
        commit: expect.any(String),
        startedAt: expect.any(String),
        environment: 'test',
      },
    });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('returns readiness and latency when PostgreSQL responds', async () => {
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    const response = await request(app).get('/api/health/ready').expect(200);

    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        database: 'up',
        latencyMs: expect.any(Number),
        databaseTiming: { latencyMs: expect.any(Number) },
      },
    });
    expect(queryRaw).toHaveBeenCalledWith(expect.arrayContaining(['SELECT 1']));
  });

  it('reports unavailable readiness while draining without querying the database', async () => {
    isDraining.mockReturnValue(true);
    await request(app).get('/api/health/ready').expect(503);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('returns a request-scoped 503 when PostgreSQL is unavailable', async () => {
    queryRaw.mockRejectedValue(new Error('private database connection details'));

    const response = await request(app).get('/api/health/ready').expect(503);

    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'The database is unavailable.',
        details: { database: 'down' },
      },
      requestId: response.headers['x-request-id'],
    });
  });

  it('bounds readiness latency when the database query never settles', async () => {
    vi.useFakeTimers();
    try {
      queryRaw.mockReturnValue(new Promise(() => {}));
      await Promise.all([
        expect(getReadiness()).rejects.toMatchObject({
          code: 'SERVICE_UNAVAILABLE',
          details: { database: 'down' },
        }),
        vi.advanceTimersByTimeAsync(READINESS_TIMEOUT_MS),
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns the error envelope for an unknown route', async () => {
    const response = await request(app).get('/api/nope').expect(404).expect('Content-Type', /json/);

    expect(response.body).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: 'The requested route was not found.' },
      requestId: response.headers['x-request-id'],
    });
  });

  it('uses the standard envelope when the rate limit is exceeded', async () => {
    const originalLimit = env.RATE_LIMIT_MAX;
    env.RATE_LIMIT_MAX = 1;
    const limitedApp = createApp();
    env.RATE_LIMIT_MAX = originalLimit;

    await request(limitedApp).get('/api/docs.json').expect(200);
    const response = await request(limitedApp).get('/api/docs.json').expect(429);

    expect(response.body).toEqual({
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' },
      requestId: response.headers['x-request-id'],
    });
  });

  it('returns CORS headers only to configured origins, including SSE and CSV preflights', async () => {
    const previous = env.CORS_ORIGINS;
    env.CORS_ORIGINS = 'https://web.example,https://other.example/';
    const configured = createApp();
    env.CORS_ORIGINS = previous;
    for (const path of ['/api/ai/chat/stream', '/api/weather/historical/export']) {
      const result = await request(configured)
        .options(path)
        .set('Origin', 'https://other.example')
        .set('Access-Control-Request-Method', 'POST')
        .expect(204);
      expect(result.headers['access-control-allow-origin']).toBe('https://other.example');
      expect(result.headers['access-control-max-age']).toBe('600');
      expect(result.headers['access-control-allow-credentials']).toBeUndefined();
    }
    const response = await request(configured).get('/api/health').set('Origin', 'null').expect(200);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(response.headers.vary).toContain('Origin');
  });

  it('uses the trusted proxy-adjacent address as the per-client rate-limit key', async () => {
    const previous = { max: env.RATE_LIMIT_MAX, proxy: env.TRUST_PROXY };
    env.RATE_LIMIT_MAX = 1;
    env.TRUST_PROXY = 1;
    const proxy = createApp();
    env.RATE_LIMIT_MAX = previous.max;
    env.TRUST_PROXY = previous.proxy;
    await request(proxy)
      .get('/api/docs.json')
      .set('X-Forwarded-For', '192.0.2.1, 198.51.100.1')
      .expect(200);
    await request(proxy)
      .get('/api/docs.json')
      .set('X-Forwarded-For', '192.0.2.2, 198.51.100.1')
      .expect(429);
    await request(proxy).get('/api/docs.json').set('X-Forwarded-For', '198.51.100.2').expect(200);
  });

  it('generates an OpenAPI 3 document with both health contracts and shared errors', async () => {
    const response = await request(app)
      .get('/api/docs.json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(response.body).toMatchObject({
      openapi: '3.1.0',
      info: { title: 'WeatherWise AI API', version: expect.stringMatching(/^\d+\.\d+\.\d+$/) },
      paths: {
        '/api/health': { get: { responses: { 200: { content: { 'application/json': {} } } } } },
        '/api/health/ready': {
          get: { responses: { 503: { $ref: '#/components/responses/ServiceUnavailable' } } },
        },
      },
      components: { schemas: { ErrorEnvelope: { type: 'object' } } },
    });
  });

  it('serves the Swagger UI directly and preserves the default security policy', async () => {
    const response = await request(app).get('/api/docs').expect(200).expect('Content-Type', /html/);
    expect(response.text).toContain('<base href="/api/docs/">');
    expect(response.text).toContain('id="swagger-ui"');
    expect(response.headers['content-security-policy']).toContain("script-src 'self'");
    await request(app).get('/api/docs/swagger-ui-init.js').expect(200);
  });
});
