import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { popularLocations } from '@/config/popular-locations';
import { test, expect } from '../../fixtures/test';
import { overview } from '../../fixtures/api';
import { seedStorage } from '../../fixtures/storage';

test('[US-01][F01] reports the warm dashboard performance budget @perf', async ({
  app,
  page,
  request,
}, testInfo) => {
  const place = popularLocations[0];
  await overview(request, place.latitude, place.longitude);
  await seedStorage(page, place);
  type Entry = PerformanceEntry & { value?: number; hadRecentInput?: boolean; startTime: number };
  await page.addInitScript(() => {
    const values = { lcpMs: 0, cls: 0 };
    Object.defineProperty(window, '__weatherwisePerf', { value: values });
    for (const type of ['largest-contentful-paint', 'layout-shift']) {
      if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as Entry[]) {
          if (type === 'largest-contentful-paint') values.lcpMs = entry.startTime;
          else if (!entry.hadRecentInput) values.cls += entry.value ?? 0;
        }
      }).observe({ type, buffered: true });
    }
  });
  const apiRequests: string[] = [];
  const scripts = new Set<string>();
  page.on('request', (resource) => {
    const path = new URL(resource.url()).pathname;
    if (path.startsWith('/api/')) apiRequests.push(path);
    if (path.startsWith('/_next/static/') && path.endsWith('.js')) scripts.add(path);
  });
  const started = performance.now();
  await app.goto('/');
  await expect(page.getByRole('heading', { name: 'Colombo', exact: true })).toBeVisible();
  const heroMs = performance.now() - started;
  const readMetrics = () =>
    page.evaluate(() => Reflect.get(window, '__weatherwisePerf') as { lcpMs: number; cls: number });
  await expect.poll(async () => (await readMetrics()).lcpMs).toBeGreaterThan(0);
  const navigation = await readMetrics();
  const overviewRequests = apiRequests.filter((path) => path === '/api/weather/overview').length;
  const assets = await Promise.all(
    [...scripts].map((path) =>
      readFile(new URL('../../../.next/' + path.slice('/_next/'.length), import.meta.url)),
    ),
  );
  const observations = {
    heroMs,
    overviewRequests,
    apiRequests,
    ...navigation,
    scriptBytes: assets.reduce((sum, asset) => sum + asset.length, 0),
    scriptGzipBytes: assets.reduce((sum, asset) => sum + gzipSync(asset).length, 0),
  };
  await testInfo.attach('dashboard-performance', {
    body: JSON.stringify(observations),
    contentType: 'application/json',
  });
  console.log(observations);
  expect(heroMs).toBeLessThan(Number(process.env.PERF_BUDGET_MS ?? 3000));
  expect(navigation.cls).toBeLessThan(0.1);
  expect(overviewRequests).toBe(1);
  expect(apiRequests.length).toBeLessThanOrEqual(6);
  expect(observations.scriptBytes).toBeGreaterThan(0);
});
