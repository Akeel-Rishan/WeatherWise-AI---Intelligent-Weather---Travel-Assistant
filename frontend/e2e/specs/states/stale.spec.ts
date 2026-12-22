import { popularLocations } from '@/config/popular-locations';
import { test, expect } from '../../fixtures/test';
import { seedStorage } from '../../fixtures/storage';
import { API } from '../../fixtures/api';
import { setScenario, worldRequests } from '../../fixtures/world';

test('[US-14][F01] shows saved weather after an expired forecast cannot refresh @smoke @states', async ({
  app,
  page,
  request,
}, testInfo) => {
  const project = ['chromium-desktop', 'chromium-mobile', 'webkit-smoke', 'firefox-smoke'].indexOf(
    testInfo.project.name,
  );
  const place = {
    ...popularLocations[0],
    latitude: (696 + 3 * Math.max(project, 0) + (testInfo.parallelIndex % 3)) / 100,
    longitude: (7979 - 2 * (testInfo.repeatEachIndex + testInfo.retry * 10)) / 100,
  };
  const cell = { lat: place.latitude, lon: place.longitude };
  const endpoint = API + '/api/weather/overview';
  await seedStorage(page, place);
  const firstRequestIndex = (await worldRequests(request)).length;
  expect((await request.get(endpoint, { params: cell })).ok()).toBe(true);
  await setScenario(request, cell, { kind: 'status', code: 503 });
  try {
    await expect
      .poll(async () => (await request.get(endpoint, { params: cell })).headers()['x-cache'], {
        timeout: 14000,
      })
      .toBe('STALE');
    await app.goto('/');
    await expect(page.getByText('Saved data', { exact: true }).first()).toBeVisible();
    const traffic = (await worldRequests(request))
      .slice(firstRequestIndex)
      .filter(
        ({ path, query }) =>
          path === '/v1/forecast' &&
          Number(query.latitude) === Number(cell.lat.toFixed(2)) &&
          Number(query.longitude) === Number(cell.lon.toFixed(2)),
      );
    expect(traffic.length).toBeGreaterThan(1);
    await testInfo.attach('forecast-cache-timeline', {
      body: JSON.stringify(
        traffic.map(({ at }) => ({ elapsedMs: Math.round(at - traffic[0].at) })),
      ),
      contentType: 'application/json',
    });
  } finally {
    await setScenario(request, cell, { kind: 'ok' });
  }
});
