import { popularLocations } from '@/config/popular-locations';
import { activityPlanSchema } from '@/types/activities';
import { test, expect } from '../../fixtures/test';
import { seedStorage } from '../../fixtures/storage';
import { API, unwrap } from '../../fixtures/api';

test('[US-12][F06] shows the activity score from the planning endpoint @smoke', async ({
  app,
  page,
  request,
}) => {
  const place = popularLocations[0];
  await seedStorage(page, place);
  await app.goto('/travel-planner');
  await page.getByRole('radio', { name: 'Cricket', exact: true }).press('Space');
  const c = await unwrap(
    await request.get(API + '/api/activities/plan', {
      params: { lat: place.latitude, lon: place.longitude, activity: 'cricket' },
    }),
    activityPlanSchema,
  );
  await expect(
    page.getByRole('img', { name: new RegExp('Suitability ' + c.summary.score + ' out of 100') }),
  ).toBeVisible();
  await expect(page).toHaveURL(/activity=cricket/);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Cricket', exact: true })).toBeChecked();
});
