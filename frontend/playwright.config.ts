import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/a11y',
  globalSetup: './e2e/a11y/global-setup.ts',
  outputDir: '../reports/a11y/' + (process.env.AUDIT_RUN ?? 'latest') + '/artifacts',
  reporter: [['dot'], ['./e2e/a11y/report.ts']],
  fullyParallel: true,
  workers: Number(process.env.AUDIT_WORKERS ?? 4),
  timeout: 85_000,
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        channel: process.env.AUDIT_BROWSER_CHANNEL || undefined,
        launchOptions: { executablePath: process.env.AUDIT_BROWSER_EXECUTABLE || undefined },
        baseURL: process.env.AUDIT_BASE_URL || 'http://localhost:3000',
        trace: 'retain-on-failure',
      },
    },
  ],
});
