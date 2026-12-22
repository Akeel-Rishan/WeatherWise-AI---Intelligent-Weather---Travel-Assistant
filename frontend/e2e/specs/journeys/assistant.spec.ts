import { test, expect } from '../../fixtures/test';
import { places } from '../../../../backend/test/fakes/world/places';

test('[US-09][US-14][F04] asks which Springfield the user means @journey', async ({
  app,
  page,
}) => {
  await app.goto('/assistant');
  await page
    .getByRole('textbox', { name: 'Message the assistant' })
    .fill('What is the weather in Springfield?');
  await page.getByRole('button', { name: 'Send message' }).click();
  const choices = page.getByRole('group', { name: 'Choose a location' });
  await expect(choices.getByRole('button', { name: /Illinois/ })).toBeVisible();
  await expect(choices.getByRole('button', { name: /Missouri/ })).toBeVisible();
  const selected = page.waitForRequest(
    (request) =>
      request.url().endsWith('/api/ai/chat/stream') &&
      Boolean(request.postDataJSON()?.locationChoice),
  );
  await choices.getByRole('button', { name: /Illinois/ }).click();
  const { lat, lon } = places.springfield;
  expect((await selected).postDataJSON()).toMatchObject({
    locationChoice: { latitude: lat, longitude: lon },
  });
  await expect(
    page.getByRole('region', { name: /^Current weather · Springfield.*Illinois/ }),
  ).toBeVisible();
});
