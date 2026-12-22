import { defineConfig, devices } from '@playwright/test';
import { warmup, web } from './settings';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  timeout: warmup + 60_000,
  workers: 1,
  retries: 0,
  outputDir: '../../../reports/live/browser-artifacts',
  reporter: [
    ['list'],
    ['json', { outputFile: '../../../reports/live/browser.json' }],
    ['html', { outputFolder: '../../../reports/live/browser-html', open: 'never' }],
  ],
  projects: [
    {
      name: 'live',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: web,
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
      },
    },
  ],
});
