import { popularLocations } from '@/config/popular-locations';
import { test, expect } from '../../fixtures/test';
import { seedStorage } from '../../fixtures/storage';

test('[US-14][F01] waits for a sleeping API before fetching the dashboard @journey', async ({
  app,
  page,
}) => {
  await seedStorage(page, popularLocations[0]);
  const release = Promise.withResolvers<void>();
  const healthPath = '**/api/health';
  await page.route(
    healthPath,
    async (route) => {
      await release.promise;
      await route.continue();
    },
    { times: 1 },
  );

  const requested: string[] = [];
  const banner = page.getByRole('region', { name: 'Server startup' });
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path === '/api/weather/overview' || path === '/api/ai/summary') requested.push(path);
  });
  try {
    const document = page.waitForResponse(
      (response) => response.request().resourceType() === 'document',
    );
    await app.goto('/');
    const response = await document;
    expect(response?.headers()['content-security-policy-report-only']).toContain(
      "frame-ancestors 'none'",
    );
    expect(response?.headers()['x-frame-options']).toBe('DENY');
    expect(response?.headers()['x-powered-by']).toBeUndefined();
    await expect(banner.getByText('Waking up the server.', { exact: true })).toBeVisible();
    expect(requested).toEqual([]);
    await page.clock.runFor(1000);
  } finally {
    release.resolve();
  }
  await expect(page.getByRole('heading', { name: 'Colombo', exact: true })).toBeVisible();
  await expect(page.getByText(/^(AI-generated|Auto summary)$/)).toBeVisible();
  await expect(banner.getByText('Waking up the server.', { exact: true })).toBeHidden();
  await expect(page.getByText(/taking too long to start/)).toHaveCount(0);
  expect(requested).toEqual(['/api/weather/overview', '/api/ai/summary']);
  const version = await page.request.get('/version.json');
  expect(version.ok()).toBe(true);
  expect(version.headers()['cache-control']).toContain('no-store');
  expect(await version.json()).toMatchObject({
    commit: expect.any(String),
    builtAt: expect.any(String),
  });
});
