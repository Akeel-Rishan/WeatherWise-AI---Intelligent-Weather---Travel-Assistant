import request from 'supertest';

import { fakeUpstream } from '../fakes/fake-upstream.js';

export async function buildTestApp(
  overrides: Partial<typeof import('../../src/config/env.js').env> = {},
  { world = false } = {},
) {
  const upstream = await fakeUpstream({ world });
  try {
    const { env } = await import('../../src/config/env.js');
    const saved = { ...env };
    Object.assign(
      env,
      {
        OPEN_METEO_GEOCODING_URL: upstream.origin + '/v1/search',
        OPEN_METEO_FORECAST_URL: upstream.origin + '/v1/forecast',
        OPEN_METEO_ARCHIVE_URL: upstream.origin + '/v1/archive',
        NOMINATIM_URL: upstream.origin,
        LLM_PROVIDER: 'mock',
      },
      overrides,
    );
    const { createApp } = await import('../../src/app.js');
    const app = createApp();
    return {
      app,
      request: request.agent(app),
      upstream,
      async close() {
        Object.assign(env, saved);
        await upstream.close();
      },
    };
  } catch (error) {
    await upstream.close();
    throw error;
  }
}
