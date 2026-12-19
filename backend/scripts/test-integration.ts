import 'dotenv/config';

import { spawnSync } from 'node:child_process';

function databaseName(connection: string) {
  try {
    const url = new URL(connection);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) return '';
    // pg treats a "database" query parameter as an override of the path.
    const name = url.searchParams.get('database') ?? decodeURIComponent(url.pathname.slice(1));
    return name;
  } catch {
    return '';
  }
}

const testUrl = process.env.DATABASE_URL_TEST;
const testName = testUrl && databaseName(testUrl);
const regularUrls = [process.env.DATABASE_URL, process.env.DIRECT_URL];

if (process.env.NODE_ENV === 'production')
  throw new Error('Integration tests cannot run in production.');
if (!testUrl || !testName)
  throw new Error('Set DATABASE_URL_TEST to a separate PostgreSQL database.');
if (
  regularUrls.some(
    (regularUrl) => regularUrl === testUrl || (regularUrl && databaseName(regularUrl) === testName),
  )
) {
  throw new Error(
    'Integration tests require a database separate from DATABASE_URL and DIRECT_URL.',
  );
}

const testEnv = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: testUrl,
  DIRECT_URL: testUrl,
  WEATHERWISE_INTEGRATION_RUN: '1',
  NOMINATIM_USER_AGENT: 'WeatherWiseAI/1.0 (contact: test@example.invalid)',
};

for (const args of [
  ['./node_modules/prisma/build/index.js', 'migrate', 'deploy'],
  ['./node_modules/prisma/build/index.js', 'generate'],
  ['./node_modules/vitest/vitest.mjs', 'run', '--config', 'vitest.integration.config.ts'],
]) {
  const child = spawnSync(process.execPath, args, {
    env: testEnv,
    stdio: 'inherit',
    windowsHide: true,
  });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
