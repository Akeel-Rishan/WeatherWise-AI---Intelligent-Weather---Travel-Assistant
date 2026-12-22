import { popularLocations } from '@/config/popular-locations';
import { compareResponse } from '@/types/compare';
import { tripDefaults, tripHref } from '@/lib/trip/search-params';
import { test, expect } from '../../fixtures/test';
import { API, unwrap } from '../../fixtures/api';

test('[US-11][F07] compares the hill-country preset and displays the engine headline @journey', async ({
  app,
  page,
  request,
}) => {
  await app.goto('/travel-planner/compare');
  await page.getByRole('button', { name: /Hill country/ }).click();
  await expect(page).toHaveURL(/\bd=/);
  await page
    .getByRole('radiogroup', { name: 'Date range' })
    .getByText('This weekend', { exact: true })
    .click();
  await expect(page.getByRole('radio', { name: 'This weekend' })).toBeChecked();
  const destinations = ['Ella', 'Kandy', 'Nuwara Eliya'].map((name) => {
    const place = popularLocations.find((item) => item.name === name)!;
    return {
      name,
      admin1: place.admin1,
      country: place.country,
      countryCode: place.countryCode,
      latitude: place.latitude,
      longitude: place.longitude,
    };
  });
  const expected = await unwrap(
    await request.post(API + '/api/destinations/compare', {
      data: { destinations, when: 'this_weekend', activity: 'sightseeing' },
    }),
    compareResponse,
  );
  expect(expected.winner).toBeTruthy();
  await expect(page.getByText(expected.winner!.headline, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Day-by-day suitability' })).toBeVisible();
});

test('[US-10][F05] saves a checked custom packing item through reloads @journey', async ({
  app,
  page,
}) => {
  const ella = popularLocations.find(({ name }) => name === 'Ella')!;
  await app.goto(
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
  await packing.getByRole('textbox', { name: 'Custom item' }).fill('Trail notebook <sample>');
  await packing.getByRole('button', { name: 'Add item' }).click();
  const checked = packing.getByRole('checkbox', { name: /Trail notebook <sample>/ });
  await checked.check();
  await expect(checked).toBeChecked();
  await page.reload();
  await expect(checked).toBeChecked();
});
