import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { testDatabaseUrl, resetDb } from '../helpers/db.js';
import { WORLD_NOW } from '../fakes/world/places.js';

const cwd = fileURLToPath(new URL('../../', import.meta.url));
const database = testDatabaseUrl({
  ...process.env,
  DATABASE_URL_TEST:
    process.env.DATABASE_URL_TEST ??
    'postgresql://weatherwise_test:weatherwise_test_local@127.0.0.1:5433/weatherwise_test',
});
const target = new URL(database);
if (!['127.0.0.1', 'localhost'].includes(target.hostname)) {
  throw new Error('The E2E test database must be on localhost.');
}

Object.assign(process.env, {
  NODE_ENV: 'test',
  PORT: '4100',
  DATABASE_URL_TEST: database,
  DATABASE_URL: database,
  DIRECT_URL: database,
  WEATHERWISE_INTEGRATION_RUN: '1',
  CORS_ORIGIN: 'http://localhost:' + (process.env.E2E_FRONTEND_PORT ?? '3100'),
  OPEN_METEO_FORECAST_URL: 'http://127.0.0.1:4110/v1/forecast',
  OPEN_METEO_ARCHIVE_URL: 'http://127.0.0.1:4110/v1/archive',
  OPEN_METEO_GEOCODING_URL: 'http://127.0.0.1:4110/v1/search',
  NOMINATIM_URL: 'http://127.0.0.1:4110',
  NOMINATIM_USER_AGENT: 'WeatherWiseAI/1.0 (contact: test@example.invalid)',
  UPSTREAM_TIMEOUT_MS: '1500',
  WEATHER_CACHE_TTL_MS: '4000',
  WEATHER_STALE_MAX_MS: '600000',
  RATE_LIMIT_MAX: '10000',
  WEATHER_RATE_LIMIT_MAX: '10000',
  LOCATION_RATE_LIMIT_MAX: '10000',
  AI_CHAT_RATE_LIMIT_MAX: '10000',
  AI_DAILY_MESSAGE_CAP: '0',
  ENABLE_AI_DEV_ROUTES: 'false',
  SUMMARY_RATE_LIMIT_MAX: '10000',
  HISTORY_WRITE_RATE_LIMIT_MAX: '10000',
  LLM_PROVIDER: 'mock',
  GEMINI_API_KEY: '',
  CLOCK_FIXED_ISO: WORLD_NOW,
  LLM_MOCK_SCRIPT: resolve(
    dirname(fileURLToPath(import.meta.url)),
    '../fakes/world/llm-rules.json',
  ),
  E2E_CONTROL_URL: 'http://127.0.0.1:4111',
});

for (const command of [['migrate', 'deploy'], ['generate']]) {
  const child = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...command], {
    cwd,
    env: process.env,
    stdio: 'inherit',
  });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
await resetDb();
const { createApp } = await import('../../src/app.js');
const { prisma } = await import('../../src/db/prisma.js');
const app = createApp();
const server = app.listen(4100, '127.0.0.1', () => console.log('E2E API ready on port 4100'));
const close = () => {
  server.close(() => {
    void prisma.$disconnect();
  });
  server.closeAllConnections();
};
process.once('SIGINT', close);
process.once('SIGTERM', close);
