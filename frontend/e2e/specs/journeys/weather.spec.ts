import { popularLocations } from '@/config/popular-locations';
import { test, expect } from '../../fixtures/test';
import { seedStorage } from '../../fixtures/storage';

test('[US-02][F02] resolves permission-granted coordinates through the geocoder @journey', async ({
  context,
  app,
  page,
}) => {
  await context.setGeolocation({ latitude: 6.92711, longitude: 79.86122, accuracy: 15 });
  await context.grantPermissions(['geolocation']);
  await app.goto('/');
  await page.getByRole('main').getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByRole('heading', { name: 'Colombo', exact: true })).toBeVisible();
  await expect(page.getByLabel('Local time in Asia/Colombo')).toBeVisible();
});

test('[US-03][F03] selects and clears tomorrow’s forecast @journey', async ({ app, page }) => {
  await seedStorage(page, popularLocations[0]);
  await app.goto('/');
  const tomorrow = page.getByRole('button', { name: /Tomorrow/ });
  await tomorrow.click();
  await expect(tomorrow).toHaveAttribute('aria-pressed', 'true');
  await tomorrow.click();
  await expect(tomorrow).toHaveAttribute('aria-pressed', 'false');
});

test('[US-13][F10] loads OpenStreetMap tiles and opens point weather without a Google key @journey', async ({
  app,
  page,
}) => {
  await seedStorage(page, popularLocations[0]);
  const tile = page.waitForResponse(
    (response) => new URL(response.url()).pathname.startsWith('/tiles/') && response.ok(),
  );
  await app.goto('/map');
  await tile;
  await expect(page.getByRole('heading', { name: 'Weather Map', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /OpenStreetMap contributors/ })).toBeVisible();
  await page.getByRole('button', { name: 'Drop pin at map center' }).click();
  await expect(page).toHaveURL(/\?pin=/);
  const close = page.getByRole('button', { name: 'Close popup' });
  await expect(close).toBeVisible();
  await expect(page.getByRole('button', { name: 'Set as my location' }).first()).toBeEnabled();
  await close.press('Escape');
  await expect(close).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Interactive weather map' })).toBeFocused();
});
