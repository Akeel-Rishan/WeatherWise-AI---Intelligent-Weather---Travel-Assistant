import { z } from 'zod';
import { test, expect } from '../../fixtures/records';
import { API, savedRecord, unwrap } from '../../fixtures/api';
import { parseDailyCsv, readDownload } from '../../fixtures/downloads';
import { savedRecordDetailSchema } from '@/types/history';
import { popularLocations } from '@/config/popular-locations';
import { buildExplorerParams } from '@/lib/historical/search-params';

test.describe.configure({ mode: 'serial' });

test('[US-04][US-05][US-08][F08][F09][F11] saves an Explorer result and downloads its daily data @smoke', async ({
  app,
  page,
  request,
  saved,
}, testInfo) => {
  const source = popularLocations[0];
  const location = {
    ...source,
    latitude:
      source.latitude + (testInfo.parallelIndex + 1) * 0.0004 + testInfo.repeatEachIndex * 0.0001,
  };
  const dates = { startDate: '2026-12-01', endDate: '2026-12-10' };
  const url = '/history?' + buildExplorerParams({ location, ...dates });
  await app.goto(url);
  await expect(page.getByRole('region', { name: 'Weather history results' })).toBeVisible();
  await page.getByRole('button', { name: 'Save to history' }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Notes (optional)')
    .fill('[e2e:' + testInfo.testId + '] Archive observations');
  const posted = page.waitForResponse(
    (response) => response.url() === API + '/api/history' && response.request().method() === 'POST',
  );
  await dialog.getByRole('button', { name: 'Save record' }).click();
  const response = await posted;
  const {
    data: { id },
  } = z.object({ data: z.object({ id: z.uuid() }) }).parse(await response.json());
  saved.track(id);
  await expect(page.getByRole('link', { name: 'View saved records' })).toBeVisible();
  const record = await savedRecord(request, id);
  await app.goto('/history/saved/' + id);
  await page.getByRole('button', { name: /^Export/ }).click();
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: /CSV \(daily data\)/ }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe('weatherwise_colombo_2026-12-01_2026-12-10_c.csv');
  const rows = parseDailyCsv(await readDownload(download));
  expect(rows).toHaveLength(record.daily.length);
  for (const [index, day] of record.daily.entries()) {
    const fields = {
      date: day.date,
      weekday: day.weekday,
      condition: day.condition.label,
      temperature_max_c: day.temperatureMax,
      temperature_min_c: day.temperatureMin,
      temperature_mean_c: day.temperatureMean,
      feels_like_max_c: day.feelsLikeMax,
      feels_like_min_c: day.feelsLikeMin,
      precipitation_sum_mm: day.precipitationSum,
      rain_sum_mm: day.rainSum,
      snowfall_sum_cm: day.snowfallSum,
      precipitation_hours: day.precipitationHours,
      wind_speed_max_kmh: day.windSpeedMax,
      wind_gusts_max_kmh: day.windGustsMax,
      sunrise: day.sunrise,
      sunset: day.sunset,
      daylight_hours: day.daylightHours,
      data_origin: day.origin,
      provisional: day.provisional,
    };
    expect(rows[index]).toMatchObject(
      Object.fromEntries(
        Object.entries(fields).map(([column, value]) => [column, String(value ?? '')]),
      ),
    );
  }
});

test('[US-05][US-06][US-07][F09] edits a saved record and deletes it from the filtered list @smoke', async ({
  app,
  page,
  request,
  saved,
}) => {
  const record = await saved.create();
  await app.goto('/history/saved');
  await page.getByRole('textbox', { name: 'Search by place or notes' }).fill(record.notes ?? '');
  const actions = page.getByRole('button', { name: 'Actions for Colombo' });
  await actions.click();
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
  const updated = record.notes + ' — checked';
  const form = page.getByRole('dialog');
  await form.getByLabel('Notes (optional)').fill(updated);
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form).toBeHidden();
  const result = await unwrap(
    await request.get(API + '/api/history/' + record.id),
    savedRecordDetailSchema,
  );
  expect(result.notes).toBe(updated);
  await actions.click();
  await page.getByRole('menuitem', { name: 'Delete', exact: true }).click();
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation.getByRole('button', { name: 'Cancel' })).toBeFocused();
  const updatedList = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === '/api/history' &&
      url.searchParams.get('q') === record.notes &&
      response.request().method() === 'GET'
    );
  });
  await confirmation.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(actions).toBeHidden();
  expect((await updatedList).ok()).toBe(true);
  expect((await request.get(API + '/api/history/' + record.id)).status()).toBe(404);
});
