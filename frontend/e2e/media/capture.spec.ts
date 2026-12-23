import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test, type Page, type Locator } from '@playwright/test';
import { popularLocations } from '@/config/popular-locations';
import { buildExplorerParams } from '@/lib/historical/search-params';
import { tripDefaults, tripHref } from '@/lib/trip/search-params';
import { seedStorage } from '../fixtures/storage';

const live = process.env.WEATHERWISE_MEDIA_TARGET === 'live';
const folder = resolve(import.meta.dirname, '../../../reports/media/captures');
const colombo = popularLocations[0];
const ella = popularLocations.find((place) => place.name === 'Ella');
const dates = { startDate: '2026-12-01', endDate: '2026-12-10' };

async function open(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.ok()).toBe(true);
  await expect(page.locator('[data-app-shell][data-hydrated]')).toBeVisible();
}
async function capture(image: Page | Locator, filename: string) {
  await mkdir(folder, { recursive: true });
  for (const quality of [82, 74, 64, 54]) {
    const bytes = await image.screenshot({
      type: 'jpeg',
      quality,
      animations: 'disabled',
      caret: 'hide',
    });
    if (bytes.length < 300_000) {
      await writeFile(resolve(folder, filename), bytes);
      console.log(filename + ' · ' + bytes.length + ' bytes');
      return;
    }
  }
  throw new Error(filename + ' exceeds the media budget.');
}

test('capture the verified reviewer screens @media', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  if (!live) await page.clock.install({ time: new Date('2026-12-19T03:00:00Z') });
  await seedStorage(page, colombo);
  await open(page, '/');
  await expect(page.getByRole('heading', { name: 'Colombo', exact: true })).toBeVisible();
  await expect(page.getByText(/^(AI-generated|Auto summary)$/)).toBeVisible();
  await capture(page, 'dashboard-light.jpg');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveClass(/dark/u);
  await capture(page, 'dashboard-dark.jpg');
  await page.emulateMedia({ colorScheme: 'light' });
  const charts = page.getByRole('tabpanel', { name: 'Temperature' });
  await expect(charts).toBeVisible();
  await capture(charts, 'forecast-charts.jpg');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await capture(page, 'dashboard-mobile.jpg');
  await page.setViewportSize({ width: 1440, height: 900 });

  await open(page, '/assistant');
  await page
    .getByRole('textbox', { name: 'Message the assistant' })
    .fill('What is the current weather in Colombo?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('article', { name: 'Assistant replied' }).first()).toBeVisible();
  const details = page.getByText('Details', { exact: true });
  if (await details.count()) await details.last().click();
  await capture(page, 'assistant.jpg');

  await open(page, '/history?' + buildExplorerParams({ location: colombo, ...dates }));
  await expect(page.getByRole('region', { name: 'Weather history results' })).toBeVisible();
  await capture(page, 'history-explorer.jpg');
  await open(page, '/history/saved');
  await expect(
    page.getByText('Weather summary for the PRD example', { exact: false }).first(),
  ).toBeVisible();
  await capture(page, 'saved-records.jpg');

  await open(page, '/travel-planner/compare');
  await page.getByRole('button', { name: /Hill country/u }).click();
  await page
    .getByRole('radiogroup', { name: 'Date range' })
    .getByText('This weekend', { exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Day-by-day suitability' })).toBeVisible();
  await capture(page, 'destination-comparison.jpg');

  if (!ella) throw new Error('Ella is missing from the location preset.');
  await open(
    page,
    tripHref({
      ...tripDefaults,
      destination: {
        name: ella.name,
        latitude: ella.latitude,
        longitude: ella.longitude,
        admin1: ella.admin1 ?? undefined,
        country: ella.country ?? undefined,
        countryCode: ella.countryCode ?? undefined,
      },
      tripType: 'hiking_trip',
      activities: ['hiking', 'photography'],
    }),
  );
  const packing = page.getByRole('region', { name: 'Packing checklist' });
  await expect(packing).toBeVisible();
  await packing.scrollIntoViewIfNeeded();
  await capture(page, 'trip-plan.jpg');

  await open(page, '/map');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  if (live) {
    const pin = page.getByRole('button', { name: /drop pin at map center/iu });
    if (await pin.isVisible()) {
      await pin.click();
      await expect(page.getByText('Point weather', { exact: false }).first()).toBeVisible();
    }
  }
  await capture(page, 'map.jpg');

  await open(page, '/about');
  await expect(page.getByText('Mohamed Rishan Akeel', { exact: false }).first()).toBeVisible();
  await capture(page, 'about.jpg');
  expect(errors).toEqual([]);
});

test('verify the demo routes and browser console @preflight', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await seedStorage(page, colombo);
  for (const route of [
    '/',
    '/assistant',
    '/travel-planner/compare',
    '/travel-planner/trip',
    '/history',
    '/history/saved',
    '/map',
    '/about',
  ]) {
    await open(page, route);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  }
  expect(await page.locator('body').textContent()).not.toContain('[[FILL:');
  expect(errors).toEqual([]);
});
