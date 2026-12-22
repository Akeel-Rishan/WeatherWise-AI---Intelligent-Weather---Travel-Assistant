import { test, expect } from '../../fixtures/test';
import { scan } from '../../a11y/axe';

const routes = [
  '/',
  '/assistant',
  '/travel-planner',
  '/travel-planner/compare',
  '/travel-planner/trip',
  '/map',
  '/history',
  '/about',
];
for (const path of routes) {
  for (const theme of ['light', 'dark'] as const) {
    test(
      '[US-15] axe checks ' + path + ' in ' + theme + ' @a11y',
      async ({ app, page }, testInfo) => {
        const mobile = testInfo.project.name === 'chromium-mobile';
        await page.setViewportSize(
          mobile ? { width: 375, height: 812 } : { width: 1280, height: 800 },
        );
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await app.goto(path);
        await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
        const result = await scan(page);
        expect(
          result.violations.filter(
            (issue) => ['serious', 'critical'].includes(issue.impact) && !issue.allowlisted,
          ),
        ).toEqual([]);
      },
    );
  }
}
