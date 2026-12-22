import { popularLocations } from '@/config/popular-locations';
import { test, expect } from '../../fixtures/test';
import { seedStorage } from '../../fixtures/storage';
import { overview } from '../../fixtures/api';

test('[US-15][F01] presents Fahrenheit data and persists the choice @smoke', async ({
  app,
  page,
  request,
}) => {
  const place = popularLocations[0];
  await seedStorage(page, place);
  await app.goto('/');
  await expect(page).toHaveTitle(/Colombo, .+°C/);
  await page.getByRole('radio', { name: /Fahrenheit/ }).click();
  const forecast = await overview(request, place.latitude, place.longitude, 'fahrenheit');
  const expected = new RegExp('Colombo, ' + Math.round(forecast.current.temperature!) + '°F');
  await expect(page).toHaveTitle(expected);
  await page.reload();
  await expect(page).toHaveTitle(expected);
  await expect(page.getByRole('radio', { name: /Fahrenheit/ })).toBeChecked();
});
