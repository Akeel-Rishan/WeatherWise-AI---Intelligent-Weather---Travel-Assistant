import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'unit',
    maxWorkers: 2,
    setupFiles: ['./test/setup/unit.setup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/weatherwise_test',
      NOMINATIM_USER_AGENT: 'WeatherWiseAI/1.0 (contact: test@example.invalid)',
    },
    exclude: [
      ...configDefaults.exclude,
      '**/.stryker-tmp/**',
      '**/*.integration.test.ts',
      '**/*.int.test.ts',
      '**/*.contract.test.ts',
      // These suites read the intentional shared data captures outside the backend sandbox.
      'src/modules/activities/activities.test.ts',
      'src/modules/ai/summary/summary.test.ts',
      'src/modules/ai/summary/summary.routes.test.ts',
    ],
  },
});
