// Step 25 section 11.2. Verify that public replies and structured logs omit private request data.
import { expect, it } from 'vitest';
import { logger } from '../../src/utils/logger.js';
import { buildTestApp } from '../helpers/app.js';
import { TEST_NOW, withPinnedClock } from '../helpers/clock.js';
import { captureLogs } from '../helpers/logs.js';

it('keeps coordinates, place names and provider diagnostics out of HTTP errors and info logs', async () => {
  const coordinates = { lat: 12.3456, lon: 65.4321 };
  const location = 'Example Orchard';
  const diagnostic = 'Example private provider diagnostic';
  const requestId = 'privacy-audit-weather';
  const { logs } = await captureLogs(logger, async () => {
    const system = await buildTestApp();
    try {
      await system.request.get('/api/locations/search').query({ q: location }).expect(200);
      await withPinnedClock(TEST_NOW, async () => {
        await system.request.get('/api/weather/current').query(coordinates).expect(200);
        system.upstream.setScenario('/v1/forecast', {
          kind: 'status',
          code: 503,
          body: { reason: diagnostic },
        });
        const failure = await system.request
          .get('/api/weather/current')
          .query({ lat: coordinates.lat + 1, lon: coordinates.lon })
          .set('x-request-id', requestId)
          .expect(502);
        expect(failure.body).toMatchObject({
          success: false,
          error: { code: 'UPSTREAM_ERROR' },
          requestId,
        });
        expect(failure.headers['x-powered-by']).toBeUndefined();
        const response = JSON.stringify({ body: failure.body, headers: failure.headers });
        for (const privateValue of [
          diagnostic,
          system.upstream.origin,
          'GEMINI_API_KEY',
          'node_modules',
          'stack',
        ]) {
          expect(response).not.toContain(privateValue);
        }
      });
    } finally {
      await system.close();
    }
  });
  const info = logs.filter(({ level }) => level === 30);
  expect(info.length).toBeGreaterThan(0);
  const messages = JSON.stringify(info);
  for (const privateValue of [
    location,
    coordinates.lat.toString(),
    coordinates.lon.toString(),
    diagnostic,
  ]) {
    expect(messages).not.toContain(privateValue);
  }
});
