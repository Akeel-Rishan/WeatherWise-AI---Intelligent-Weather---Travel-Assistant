import { readDataset } from '../../../../backend/evals/schema';
import { places } from '../../../../backend/test/fakes/world/places';
import type { APIRequestContext } from '@playwright/test';
import type { Location } from '@/types/location';
import { test, expect } from '../../fixtures/test';
import { seedStorage } from '../../fixtures/storage';
import { setLlmMode } from '../../fixtures/world';

const cases = (await readDataset()).filter(({ tags }) => tags.includes('ui'));
for (const item of cases) {
  const turn = item.turns[0];
  const selected = turn.context?.selectedPlace;
  const place = selected ? places[selected] : undefined;
  const location: Location | undefined = place
    ? {
        id: 'fixture:' + selected,
        name: place.name,
        admin1: place.region,
        admin2: null,
        country: place.country,
        countryCode: place.code,
        latitude: place.lat,
        longitude: place.lon,
        timezone: place.zone,
        elevation: null,
        population: null,
        displayName: [place.name, place.region, place.country].join(', '),
        source: 'coordinates',
      }
    : undefined;
  const fallback = item.mode === 'ai_down';
  const prepare = fallback
    ? (request: APIRequestContext) => setLlmMode(request, 'unavailable', turn.user)
    : async () => undefined;
  const target = item.expect.clarification
    ? { role: 'group' as const, name: 'Choose a location' }
    : {
        role: 'region' as const,
        name: item.expect.cardTypes?.includes('forecast') ? /^Forecast ·/ : /^Current weather ·/,
      };
  const noticeCount = Number(fallback);

  test('[US-09][F04] evaluation UI ' + item.id + ' @journey', async ({ app, page, request }) => {
    await seedStorage(page, location);
    await prepare(request);
    await app.goto('/assistant');
    await page.getByRole('textbox', { name: 'Message the assistant' }).fill(turn.user);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole(target.role, { name: target.name }).first()).toBeVisible();
    await expect(
      page.getByText('AI assistant temporarily unavailable', { exact: true }),
    ).toHaveCount(noticeCount);
  });
}
