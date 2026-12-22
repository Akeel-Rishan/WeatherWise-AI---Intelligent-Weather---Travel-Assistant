import { expect, test } from '../../fixtures/test';

test('[US-01][F01][F03] opens the dashboard and loads Colombo weather @smoke', async ({
  app,
  page,
  request,
}) => {
  const ordered: string[] = [];
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    if (path === '/api/weather/overview' || path === '/api/ai/summary') ordered.push(path);
  });
  await app.goto('/');
  await page.getByRole('button', { name: 'Colombo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Colombo', exact: true })).toBeVisible();
  const response = await request.get(
    'http://localhost:4100/api/weather/overview?lat=6.9271&lon=79.8612',
  );
  expect(response.ok()).toBe(true);
  const { data } = await response.json();
  await expect(page).toHaveTitle(
    new RegExp('Colombo, ' + Math.round(data.current.temperature) + '°C'),
  );
  await expect(page.getByLabel('Local time in Asia/Colombo')).toContainText('8:30');
  await expect(page.getByText(/^(AI-generated|Auto summary)$/)).toBeVisible();
  expect(ordered.slice(0, 2)).toEqual(['/api/weather/overview', '/api/ai/summary']);
  await expect(page.getByRole('main')).not.toContainText(/NaN|undefined/);
});
