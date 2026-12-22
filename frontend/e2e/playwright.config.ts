import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../../', import.meta.url));
const baseURL = 'http://localhost:' + (process.env.E2E_FRONTEND_PORT ?? '3100');
const reuseExistingServer = !process.env.CI && process.env.E2E_REUSE_STACK === '1';
const browserExecutable = process.env.E2E_CHROMIUM_EXECUTABLE;
const artifactRoot = '../../reports/e2e';
const chromium = { launchOptions: { executablePath: browserExecutable || undefined } };
const smokeOnly = /@smoke/;

export default defineConfig({
  testDir: './specs',
  tsconfig: '../tsconfig.json',
  globalSetup: './global-setup.ts',
  fullyParallel: true,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  workers: process.env.CI ? 2 : '50%',
  retries: process.env.CI ? 2 : 0,
  forbidOnly: Boolean(process.env.CI),
  grepInvert: process.env.E2E_INCLUDE_PERF === '1' ? /@quarantine/ : /@quarantine|@perf/,
  outputDir: artifactRoot + '/artifacts',
  reporter:
    process.env.E2E_BLOB_REPORT === '1'
      ? [['list'], ['blob', { outputDir: artifactRoot + '/blob' }]]
      : [
          ['list'],
          ['html', { outputFolder: artifactRoot + '/html', open: 'never' }],
          ['junit', { outputFile: artifactRoot + '/junit.xml' }],
          ['json', { outputFile: artifactRoot + '/results.json' }],
          ...(process.env.GITHUB_ACTIONS ? [['github'] as const] : []),
        ],
  use: {
    baseURL,
    locale: 'en-US',
    timezoneId: 'Asia/Colombo',
    colorScheme: 'light',
    permissions: [],
    reducedMotion: 'no-preference',
    actionTimeout: 10_000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: process.env.CI ? 'retain-on-failure' : 'off',
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], ...chromium, viewport: { width: 1280, height: 800 } },
    },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'], ...chromium } },
    {
      name: 'chromium-tablet',
      grep: /@responsive/,
      use: { ...devices['iPad Mini landscape'], ...chromium, browserName: 'chromium' },
    },
    ...(process.env.E2E_CROSS_BROWSER === '1'
      ? [
          { name: 'webkit-smoke', grep: smokeOnly, use: devices['Desktop Safari'] },
          { name: 'firefox-smoke', grep: smokeOnly, use: devices['Desktop Firefox'] },
        ]
      : []),
  ],
  webServer:
    process.env.E2E_MANUAL_STACK === '1'
      ? undefined
      : [
          {
            name: 'Fake weather world',
            cwd,
            command:
              'node backend/node_modules/tsx/dist/cli.mjs backend/test/fakes/world-server.ts',
            url: 'http://127.0.0.1:4111/health',
            reuseExistingServer,
          },
          {
            name: 'Backend',
            cwd,
            command: 'node backend/node_modules/tsx/dist/cli.mjs backend/test/e2e/start-api.ts',
            url: 'http://127.0.0.1:4100/api/health/ready',
            reuseExistingServer,
          },
          {
            name: 'Frontend production',
            cwd,
            command: 'node frontend/e2e/scripts/browser-app.mjs',
            url: baseURL,
            reuseExistingServer,
            timeout: 180_000,
            stdout: 'pipe',
            stderr: 'pipe',
          },
        ],
});
