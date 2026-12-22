import { popularLocations } from '@/config/popular-locations';
import { test, expect } from '../../fixtures/test';
import { seedStorage } from '../../fixtures/storage';
import { overview } from '../../fixtures/api';

test('[US-09][F04] streams a grounded answer and restores the conversation @smoke', async ({
  app,
  page,
  request,
}) => {
  const place = popularLocations[0];
  await seedStorage(page, place);
  await app.goto('/assistant');
  const input = page.getByRole('textbox', { name: 'Message the assistant' });
  const question = 'What is the current weather in Colombo?';
  await input.fill(question);
  await page.getByRole('button', { name: 'Send message' }).click();
  const forecast = await overview(request, place.latitude, place.longitude);
  const answer =
    'It is ' + forecast.current.temperature + '°C with ' + forecast.current.condition.label + '.';
  await expect(page.getByText(answer, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(answer, { exact: true })).toBeVisible();
  await expect(page.getByText(question, { exact: true })).toBeVisible();
});
