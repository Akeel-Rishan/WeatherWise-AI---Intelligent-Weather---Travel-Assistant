import { expect, test } from '../../fixtures/test';

test('[F12] publishes About identity, sources and attribution @smoke', async ({ app, page }) => {
  await app.goto('/about');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Mohamed Rishan Akeel' })).toBeVisible();
  await expect(main.getByText('University of Moratuwa', { exact: false })).toBeVisible();
  await expect(main.getByRole('link', { name: /github profile/i })).toHaveAttribute(
    'href',
    'https://github.com/Akeel-Rishan',
  );
  await expect(main.getByRole('link', { name: /github profile/i })).toHaveAttribute(
    'rel',
    /noopener/,
  );
  await expect(main.getByRole('link', { name: /linkedin/i })).toHaveAttribute(
    'href',
    /linkedin\.com\/school\/pmaccelerator/,
  );
  await expect(main.getByText('Connected', { exact: true })).toBeVisible();
  await expect(main).not.toContainText('[[FILL:');
  await expect(page).toHaveTitle(/About.*WeatherWise AI/);
});
