import { configDefaults, defineConfig } from 'vitest/config';
import exclusions from './test/coverage-exclusions.json' with { type: 'json' };

const databaseRun = process.env.WEATHERWISE_INTEGRATION_RUN === '1';
const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/weatherwise_test',
  NOMINATIM_USER_AGENT: 'WeatherWiseAI/1.0 (contact: test@example.invalid)',
};
const serviceTests = {
  pool: 'forks' as const,
  fileParallelism: false,
  hookTimeout: 60_000,
  testTimeout: 30_000,
  setupFiles: ['./test/setup/integration.setup.ts'],
};

export default defineConfig({
  test: {
    maxWorkers: 4,
    projects: [
      {
        test: {
          name: 'unit',
          setupFiles: ['./test/setup/unit.setup.ts'],
          exclude: [
            ...configDefaults.exclude,
            '**/.stryker-tmp/**',
            '**/*.integration.test.ts',
            '**/*.int.test.ts',
            '**/*.contract.test.ts',
            'test/perf/**',
          ],
          env: testEnv,
        },
      },
      ...(databaseRun
        ? [
            {
              test: {
                ...serviceTests,
                name: 'integration',
                include: ['test/**/*.integration.test.ts', 'test/**/*.int.test.ts'],
              },
            },
            {
              test: { ...serviceTests, name: 'contract', include: ['test/**/*.contract.test.ts'] },
            },
          ]
        : []),
      ...(process.argv.includes('perf')
        ? [
            {
              test: {
                name: 'perf',
                include: ['test/perf/**/*.perf.ts'],
                env: testEnv,
                setupFiles: ['./test/setup/unit.setup.ts'],
              },
            },
          ]
        : []),
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['**/*.test.ts', ...Object.keys(exclusions)],
      reporter: ['text-summary', 'json-summary', 'json', 'lcov', 'html'],
      reportsDirectory: '../reports/testing/final',
      ...(process.env.COVERAGE_BASELINE === '1'
        ? {}
        : {
            thresholds: {
              statements: 85,
              lines: 85,
              functions: 85,
              branches: 78,
              'src/middleware/**/*.ts': { statements: 90, lines: 90, functions: 90, branches: 85 },
              'src/**/*.service.ts': { statements: 85, lines: 85, functions: 85, branches: 78 },
              'src/**/*.{controller,routes}.ts': {
                statements: 80,
                lines: 80,
                functions: 80,
                branches: 70,
              },
            },
          }),
    },
  },
});
