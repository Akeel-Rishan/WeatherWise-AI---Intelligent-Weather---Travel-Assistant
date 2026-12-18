import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createApp } from './app.js';
import { READINESS_TIMEOUT_MS } from './config/constants.js';
import { env } from './config/env.js';
import { getReadiness } from './modules/health/health.service.js';

const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));
vi.mock('./db/prisma.js', () => ({ prisma: { $queryRaw: queryRaw } }));

describe('WeatherWise API', () => {
  const app = createApp();

  beforeEach(() => {
    queryRaw.mockReset();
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
      },
    });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('returns readiness and latency when PostgreSQL responds', async () => {
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    const response = await request(app).get('/api/health/ready').expect(200);

    expect(response.body).toEqual({
      success: true,
      data: { status: 'ok', database: 'up', latencyMs: expect.any(Number) },
    });
    expect(queryRaw).toHaveBeenCalledWith(expect.arrayContaining(['SELECT 1']));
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
      const rejected = expect(getReadiness()).rejects.toMatchObject({
        code: 'SERVICE_UNAVAILABLE',
        details: { database: 'down' },
      });

      await vi.advanceTimersByTimeAsync(READINESS_TIMEOUT_MS);
      await rejected;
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

    await request(limitedApp).get('/api/health').expect(200);
    const response = await request(limitedApp).get('/api/health').expect(429);

    expect(response.body).toEqual({
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' },
      requestId: response.headers['x-request-id'],
    });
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
