import { defineConfig, devices } from '@playwright/test';

const live = process.env.WEATHERWISE_MEDIA_TARGET === 'live';
const baseURL =
  process.env.WEATHERWISE_MEDIA_WEB ??
  (live
    ? process.env.LIVE_WEB_URL
    : 'http://localhost:' + (process.env.E2E_FRONTEND_PORT ?? '3100'));
if (!baseURL) throw new Error('Set LIVE_WEB_URL for hosted media.');

export default defineConfig({
  testDir: '.',
  testMatch: 'capture.spec.ts',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  retries: 0,
  workers: 1,
  outputDir: '../../../reports/media/playwright',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    viewport: { width: 1440, height: 900 },
    timezoneId: 'Asia/Colombo',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
  },
});
