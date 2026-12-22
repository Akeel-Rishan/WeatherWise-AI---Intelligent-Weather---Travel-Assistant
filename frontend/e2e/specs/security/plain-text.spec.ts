import { test, expect } from '../../fixtures/records';

test('[US-14][F09] renders a saved note as literal text @security', async ({
  app,
  page,
  saved,
}) => {
  const notes = 'Cloud notes <draft> & temperature checks';
  const record = await saved.create({ notes, startDate: '2026-12-02', endDate: '2026-12-08' });
  await app.goto('/history/saved/' + record.id);
  await expect(page.getByText(notes, { exact: true })).toBeVisible();
});
