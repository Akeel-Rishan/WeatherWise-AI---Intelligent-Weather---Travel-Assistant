import { test, expect } from '../../fixtures/test';

test('[US-15] keeps the dashboard and mobile composer within the viewport @smoke @responsive', async ({
  app,
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await app.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const navigation = page.getByRole('dialog');
  await expect(navigation.getByRole('link', { name: 'AI Assistant' })).toBeVisible();
  await navigation.getByRole('link', { name: 'AI Assistant' }).click();
  await expect(page.getByRole('heading', { name: 'AI Assistant' })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 440 });
  await expect(page.getByRole('textbox', { name: 'Message the assistant' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
});
