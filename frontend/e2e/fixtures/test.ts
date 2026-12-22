import { test as base, expect } from '@playwright/test';
import { WORLD_NOW } from '../../../backend/test/fakes/world/places';
import { seedStorage } from './storage';
import consoleAllowlist from './console-allowlist.json' with { type: 'json' };

type App = {
  goto(path: string): Promise<void>;
};
const allowedOrigins = new Set([
  'http://localhost:' + (process.env.E2E_FRONTEND_PORT ?? '3100'),
  'http://localhost:4100',
  'http://localhost:4110',
  'http://127.0.0.1:4100',
  'http://127.0.0.1:4110',
]);

export const test = base.extend<{ app: App }>({
  app: async ({ page, context }, runFixture) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const violations: string[] = [];
    await page.exposeFunction('recordWeatherWisePolicyViolation', (directive: string) => {
      violations.push(directive);
    });
    await page.addInitScript(() => {
      const record = Reflect.get(window, 'recordWeatherWisePolicyViolation') as (
        directive: string,
      ) => Promise<void>;
      window.addEventListener('securitypolicyviolation', (event) => {
        void record(event.effectiveDirective);
      });
    });
    page.on('console', (message) => {
      if (!['warning', 'error'].includes(message.type())) return;
      const text = message.text();
      if (
        message.type() === 'warning' &&
        consoleAllowlist.some(({ pattern }) => new RegExp(pattern).test(text))
      )
        return;
      errors.push(text);
    });
    page.on('dialog', (dialog) => {
      errors.push('Unexpected ' + dialog.type() + ' dialog');
      void dialog.dismiss();
    });
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (allowedOrigins.has(url.origin)) return route.continue();
      errors.push('Blocked external request to ' + url.origin);
      return route.abort();
    });
    await page.clock.install({ time: new Date(WORLD_NOW) });
    await seedStorage(page);
    await runFixture({
      goto: async (path) => {
        await page.goto(path);
        await expect(page.locator('[data-app-shell]')).toHaveAttribute('data-hydrated', 'true');
      },
    });
    expect(errors, 'Browser console, dialog and network diagnostics').toEqual([]);
    expect(violations, 'Content security policy diagnostics').toEqual([]);
  },
});

export { expect };
