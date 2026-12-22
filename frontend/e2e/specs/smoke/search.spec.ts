import { test, expect } from '../../fixtures/test';
import { worldRequests } from '../../fixtures/world';

test('[US-01][F02] searches London and restores the selected region after reload @smoke', async ({
  app,
  page,
  request,
}) => {
  await app.goto('/');
  const input = page.getByRole('combobox', { name: 'Location search' });
  await input.fill('London');
  const options = page.getByRole('listbox').getByRole('option');
  await expect(options).toHaveCount(3);
  await expect(options.filter({ hasText: 'Kentucky' })).toBeVisible();
  await options.filter({ hasText: 'Ontario' }).click();
  await expect(page.getByRole('heading', { name: 'London', exact: true })).toBeVisible();
  await expect(page.getByLabel('Local time in America/Toronto')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Local time in America/Toronto')).toBeVisible();
  const sent = (await worldRequests(request)).filter(
    ({ path, query }) => path === '/v1/search' && query.name?.toLowerCase() === 'london',
  );
  expect(sent.length).toBeGreaterThan(0);
});
