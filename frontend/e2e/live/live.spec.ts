import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { popularLocations } from '@/config/popular-locations';
import { buildExplorerParams } from '@/lib/historical/search-params';
import { api, web, local, warmup } from './settings';
import consoleAllowlist from '../fixtures/console-allowlist.json' with { type: 'json' };

async function watchBrowser(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', () => errors.push('Uncaught browser error'));
  page.on('console', (message) => {
    if (!['error', 'warning'].includes(message.type())) return;
    if (
      message.type() === 'warning' &&
      consoleAllowlist.some(({ pattern }) => new RegExp(pattern).test(message.text()))
    )
      return;
    errors.push(message.type() + ' on ' + new URL(page.url()).pathname);
  });
  await page.exposeFunction('recordLivePolicy', (directive: string) => {
    errors.push('CSP: ' + directive);
  });
  await page.addInitScript(() => {
    window.addEventListener('securitypolicyviolation', (event) => {
      void (Reflect.get(window, 'recordLivePolicy') as (value: string) => Promise<void>)(
        event.effectiveDirective,
      );
    });
  });
  const googleDomains = ['googleapis.com', 'gstatic.com', 'google.com', 'googleusercontent.com'];
  await page.context().route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const maps =
      !local &&
      (googleDomains.some((host) => url.hostname === host || url.hostname.endsWith('.' + host)) ||
        url.hostname === 'tile.openstreetmap.org');
    if (![api, web].includes(url.origin) && !maps) {
      errors.push('Unexpected host ' + url.hostname);
      await route.abort();
      return;
    }
    if (url.origin === api && url.pathname === '/api/ai/summary') {
      url.searchParams.set('mode', 'template');
      await route.continue({ url: url.toString() });
      return;
    }
    await route.continue();
  });
  return errors;
}

test('production routes, headers and weather @live-smoke', async ({ page }, info) => {
  const errors = await watchBrowser(page);
  const started = performance.now();
  const home = await page.goto('/');
  expect(home?.headers()['x-content-type-options']).toBe('nosniff');
  expect(home?.headers()['x-frame-options']).toBe('DENY');
  expect(home?.headers()['content-security-policy-report-only']).toContain(
    "frame-ancestors 'none'",
  );
  expect(home?.headers()['x-powered-by']).toBeUndefined();
  await page.getByRole('button', { name: 'Colombo', exact: true }).click();
  const hero = page.getByRole('heading', { name: 'Colombo', exact: true });
  await expect(hero).toBeVisible({ timeout: warmup + 25_000 });
  const coldMs = Math.round(performance.now() - started);
  await expect(page.getByText(/^(AI-generated|Auto summary)$/)).toBeVisible();
  const warmStarted = performance.now();
  await page.reload();
  await expect(hero).toBeVisible();
  const warmMs = Math.round(performance.now() - warmStarted);
  const version = await page.request.get(web + '/version.json');
  expect(version.ok()).toBe(true);
  expect(version.headers()['cache-control']).toContain('no-store');
  for (const pathname of ['/assistant', '/travel-planner', '/map', '/history', '/about']) {
    const result = await page.goto(pathname);
    expect(result?.ok()).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('[[FILL:');
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await expect(hero).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(375);
  await info.attach('live-timings', {
    body: JSON.stringify({ coldMs, warmMs, width: 375 }),
    contentType: 'application/json',
  });
  console.log(
    '| Browser check | Cold ms | Warm ms |\n| --- | ---: | ---: |\n| Dashboard | ' +
      coldMs +
      ' | ' +
      warmMs +
      ' |',
  );
  expect(warmMs).toBeLessThan(3000);
  expect(errors).toEqual([]);
});

if (process.env.LIVE_ALLOW_AI === '1') {
  test('assistant returns a grounded response @live-smoke', async ({ page }) => {
    const errors = await watchBrowser(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Colombo', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Colombo', exact: true })).toBeVisible({
      timeout: warmup + 25_000,
    });
    await page.goto('/assistant');
    await page.getByRole('textbox', { name: 'Message the assistant' }).fill('Will it rain today?');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('region', { name: /Forecast/ })).toBeVisible({
      timeout: warmup + 25_000,
    });
    await page.getByRole('button', { name: 'Details' }).click();
    await expect(page.getByText('Figures checked against live data')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

if (process.env.LIVE_ALLOW_WRITES === '1') {
  test('saves and cleans up an isolated history record @live-smoke', async ({ page, request }) => {
    const errors = await watchBrowser(page);
    const tag = '[smoke:' + randomUUID() + ']';
    const ids = new Set<string>();
    const location = { ...popularLocations[0], latitude: 6.9278 };
    try {
      await page.goto(
        '/history?' +
          buildExplorerParams({ location, startDate: '2026-12-01', endDate: '2026-12-10' }),
      );
      await page.getByRole('button', { name: 'Save to history' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Notes (optional)').fill(tag);
      const pending = page.waitForResponse(
        (response) =>
          response.url() === api + '/api/history' && response.request().method() === 'POST',
      );
      await dialog.getByRole('button', { name: 'Save record' }).click();
      const response = await pending;
      const { data } = z.object({ data: z.object({ id: z.uuid() }) }).parse(await response.json());
      ids.add(data.id);
      await expect(page.getByRole('link', { name: 'View saved records' })).toBeVisible();
      await page.goto('/history/saved/' + data.id);
      await page.getByRole('button', { name: 'Delete', exact: true }).click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Delete', exact: true })
        .click();
      await expect(page.getByRole('alertdialog')).toBeHidden();
      expect((await request.get(api + '/api/history/' + data.id)).status()).toBe(404);
    } finally {
      const response = await request.get(api + '/api/history?' + new URLSearchParams({ q: tag }));
      const items = z
        .object({
          data: z.object({
            items: z.array(z.object({ id: z.uuid(), notes: z.string().nullable() })),
          }),
        })
        .parse(await response.json()).data.items;
      for (const item of items) if (item.notes?.startsWith(tag)) ids.add(item.id);
      const cleanup = await Promise.all(
        [...ids].map((id) => request.delete(api + '/api/history/' + id)),
      );
      expect(cleanup.every((result) => result.ok() || result.status() === 404)).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}
