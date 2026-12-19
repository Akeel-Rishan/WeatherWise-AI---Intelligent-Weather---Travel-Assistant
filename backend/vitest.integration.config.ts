import { defineConfig } from 'vitest/config';

if (
  process.env.WEATHERWISE_INTEGRATION_RUN !== '1' ||
  process.env.NODE_ENV !== 'test' ||
  !process.env.DATABASE_URL_TEST ||
  process.env.DATABASE_URL !== process.env.DATABASE_URL_TEST ||
  process.env.DIRECT_URL !== process.env.DATABASE_URL_TEST
) {
  throw new Error(
    'Use npm run test:integration to validate the separate database before running tests.',
  );
}

export default defineConfig({
  test: { include: ['test/**/*.integration.test.ts'], maxWorkers: 1 },
});
