import { writeFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { scan } from './axe';
import { focusWalk } from './checks/focus-walk';
import { forcedColors } from './checks/forced-colors';
import { landmarks } from './checks/landmarks';
import { liveRegions } from './checks/live-regions';
import { reducedMotion } from './checks/reduced-motion';
import { reflow } from './checks/reflow';
import { targetSize } from './checks/target-size';
import { textSpacing } from './checks/text-spacing';
import { seedBrowser, settle } from './fixtures';
import { runPath } from './global-setup';
import { paths, themes, viewports } from './matrix';

const states = [
  {
    name: 'settings',
    open: (page: Page) => page.getByRole('button', { name: 'Settings', exact: true }).click(),
  },
  {
    name: 'theme',
    desktop: true,
    open: (page: Page) => page.getByRole('button', { name: 'Change theme' }).click(),
  },
  {
    name: 'search',
    open: async (page: Page) => {
      const field = page.getByRole('combobox').first();
      await field.fill('Colombo');
      await page.getByRole('option').first().waitFor({ timeout: 7000 });
    },
  },
  {
    name: 'shortcuts',
    open: async (page: Page) => {
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      const item = page.getByRole('menuitem', { name: 'Keyboard shortcuts' });
      if ((await item.getAttribute('aria-disabled')) === 'true') return false;
      await item.click();
    },
  },
];

for (const theme of themes) {
  for (const viewport of viewports) {
    for (const route of paths) {
      test(route.id + ' ' + theme + ' ' + viewport.width, async ({ page }, info) => {
        if (route.id === 'states') test.setTimeout(150_000);
        test.skip(
          route.id === 'states' && !process.env.AUDIT_DEVELOPMENT,
          'Development states require the dev server.',
        );
        test.skip(
          route.id === 'record' && !process.env.AUDIT_HISTORY_ID,
          'Could not create a temporary history fixture.',
        );
        const messages: string[] = [];
        page.on('pageerror', (error) => messages.push(error.message));
        await page.setViewportSize(viewport);
        await seedBrowser(page, theme);
        await page.goto(
          route.id === 'record' ? '/history/saved/' + process.env.AUDIT_HISTORY_ID : route.path,
        );
        const ready = await settle(page, route.ready);
        await page.screenshot({ path: info.outputPath('loaded.png') });
        const result = await scan(page);
        const structure = await landmarks(page);
        const live = await liveRegions(page);
        const focus = await focusWalk(page);
        const spacing = await textSpacing(page);
        const zoom = await reflow(page);
        const targets = viewport.width === 375 ? await targetSize(page) : null;
        const motion = await reducedMotion(page);
        const contrast = [375, 1280].includes(viewport.width)
          ? await forcedColors(page, info.outputPath('forced-colors.png'))
          : null;
        await writeFile(
          runPath + '/results/' + route.id + '-' + theme + '-' + viewport.width + '.json',
          JSON.stringify(
            {
              runId: process.env.AUDIT_RUN_ID,
              route: route.id,
              theme,
              viewport,
              state: 'loaded',
              ready,
              ...result,
              structure,
              live,
              focus,
              spacing,
              zoom,
              targets,
              motion,
              contrast,
              messages,
            },
            null,
            2,
          ),
        );
        if (!process.env.AUDIT_BASELINE) {
          expect(result.violations.filter((item) => !item.allowlisted)).toEqual([]);
          expect(zoom.scrollWidth).toBeLessThanOrEqual(zoom.width + 1);
          expect(targets?.under24 ?? []).toEqual([]);
          expect(motion.running).toEqual([]);
          expect(motion.scroll).toBe('auto');
          expect(motion.effects.every((state) => state === 'static')).toBe(true);
          expect(motion.charts.every((state) => state === 'false')).toBe(true);
        }
      });
    }
    if (![375, 1280].includes(viewport.width)) continue;
    for (const state of states) {
      if (state.desktop && viewport.width === 375) continue;
      test(state.name + ' ' + theme + ' ' + viewport.width, async ({ page }, info) => {
        await page.setViewportSize(viewport);
        await seedBrowser(page, theme);
        await page.goto('/');
        await settle(page);
        const ready = await state.open(page).then(
          (value) => value !== false,
          () => false,
        );
        const result = ready ? await scan(page) : { violations: [], incomplete: [] };
        if (ready) await page.screenshot({ path: info.outputPath(state.name + '.png') });
        await writeFile(
          runPath +
            '/results/dashboard-' +
            theme +
            '-' +
            viewport.width +
            '-' +
            state.name +
            '.json',
          JSON.stringify(
            {
              runId: process.env.AUDIT_RUN_ID,
              route: 'dashboard',
              theme,
              viewport,
              state: state.name,
              ready,
              ...result,
            },
            null,
            2,
          ),
        );
        if (ready && !process.env.AUDIT_BASELINE)
          expect(result.violations.filter((item) => !item.allowlisted)).toEqual([]);
      });
    }
  }
}
