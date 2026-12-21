import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { scan } from './axe';
import { seedBrowser } from './fixtures';
import { runPath } from './global-setup';

test.describe('supplemental browser checks', () => {
  test.skip(
    !process.env.AUDIT_EXTENDED,
    'Set AUDIT_EXTENDED=1 for interactive and performance checks.',
  );

  test('settings and keyboard navigation', async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedBrowser(page, 'light');
    await page.goto('/');
    const main = page.getByRole('main');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(main).toBeFocused();
    await page.keyboard.press('/');
    const search = page.getByRole('combobox').first();
    await expect(search).toBeFocused();
    await page.keyboard.press('/');
    await expect(search).toHaveValue('/');
    await page.keyboard.press('Escape');
    const trigger = page.getByRole('button', { name: 'Settings', exact: true });
    await trigger.click();
    await page.getByRole('menuitemcheckbox', { name: /Single-key shortcuts/ }).click();
    await trigger.focus();
    await page.keyboard.press('/');
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Control+k');
    await expect(search).toBeFocused();
    await page.keyboard.press('Escape');
    await trigger.click();
    await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click();
    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(dialog).toBeVisible();
    await page.screenshot({ path: info.outputPath('shortcuts.png') });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'About' })
      .click();
    await expect(main.getByRole('heading', { level: 1 })).toBeFocused();
  });

  test('weather effect CPU, layout and motion budget', async ({ page, context }, info) => {
    test.skip(!process.env.AUDIT_DEVELOPMENT, 'The weather effects lab requires the dev server.');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/dev/states');
    const lab = page.getByRole('region', { name: 'Weather effects', exact: true });
    await lab.getByText('storm', { exact: true }).click();
    const storm = lab.locator('[data-weather-fx="storm"]').nth(6);
    await storm.locator('..').scrollIntoViewIfNeeded();
    await expect(storm).toHaveAttribute('data-playing', 'playing');
    await storm.locator('..').evaluate((element) => element.classList.add('audit-effect-surface'));
    await page.addStyleTag({
      content: `
      body * { visibility:hidden; }
      body :not(.audit-effect-surface, .audit-effect-surface *) {
        animation-play-state:paused!important;
      }
      body .audit-effect-surface {
        position:fixed; inset:1rem auto auto 1rem; width:27rem; height:21rem;
        visibility:visible; z-index:5000;
      }
      body .audit-effect-surface * { visibility:visible; }
    `,
    });
    await page.waitForTimeout(350);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const isolated = page.locator('.audit-effect-surface [data-weather-fx="storm"]');
    const measures = await isolated.evaluate(async (element) => {
      const intervals: number[] = [];
      const longTasks: number[] = [];
      let shift = 0;
      const observers: PerformanceObserver[] = [];
      for (const type of ['longtask', 'layout-shift']) {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (type === 'longtask') longTasks.push(entry.duration);
            else {
              const item = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
              if (!item.hadRecentInput) shift += item.value;
            }
          }
        });
        observer.observe({ type });
        observers.push(observer);
      }
      await new Promise<void>((done) => {
        let first = 0,
          previous = 0;
        const measure = (time: number) => {
          first ||= time;
          if (previous) intervals.push(time - previous);
          previous = time;
          if (time - first >= 4500) done();
          else requestAnimationFrame(measure);
        };
        requestAnimationFrame(measure);
      });
      observers.forEach((observer) => observer.disconnect());
      const animations = element
        .getAnimations({ subtree: true })
        .filter((animation) => animation.playState === 'running');
      const keys = [
        ...new Set(
          animations.flatMap((animation) =>
            animation.effect instanceof KeyframeEffect
              ? animation.effect.getKeyframes().flatMap((frame) => Object.keys(frame))
              : [],
          ),
        ),
      ].filter((key) => !['offset', 'computedOffset', 'easing', 'composite'].includes(key));
      return {
        running: animations.length,
        keyframeProperties: keys,
        frames: intervals.length,
        fps: (1000 * intervals.length) / intervals.reduce((a, b) => a + b, 0),
        longTasks,
        layoutShift: shift,
      };
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.screenshot({ path: info.outputPath('storm.png') });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(isolated).toHaveAttribute('data-playing', 'static');
    await writeFile(runPath + '/weather-performance.json', JSON.stringify(measures, null, 2));
    expect(measures.running).toBeGreaterThan(0);
    expect(measures.running).toBeLessThanOrEqual(24);
    expect(measures.keyframeProperties.every((key) => ['transform', 'opacity'].includes(key))).toBe(
      true,
    );
    expect(measures.layoutShift).toBe(0);
    expect(measures.fps).toBeGreaterThanOrEqual(55);
    expect(measures.longTasks).toEqual([]);
  });

  test('weather controls pause and honor device preferences', async ({ page }) => {
    test.skip(!process.env.AUDIT_DEVELOPMENT, 'The weather effects lab requires the dev server.');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/dev/states');
    const summary = page.getByText('Responsive stress samples', { exact: true });
    await summary.click();
    const hero = summary.locator('..').getByRole('article', { name: 'Current weather' });
    await hero.scrollIntoViewIfNeeded();
    const effect = hero.locator('[data-weather-fx]');
    await expect(effect).toHaveAttribute('data-playing', 'playing');
    await hero.getByRole('button', { name: 'Pause weather effects' }).click();
    await expect(effect).toHaveAttribute('data-playing', 'paused');
    await expect(hero.getByRole('button', { name: 'Play weather effects' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await hero.getByRole('button', { name: 'Play weather effects' }).click();
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(effect).toHaveAttribute('data-playing', 'paused');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
      window.scrollTo(0, document.body.scrollHeight);
    });
    await expect(effect).toHaveAttribute('data-playing', 'paused');
    await hero.scrollIntoViewIfNeeded();
    await expect(effect).toHaveAttribute('data-playing', 'playing');
    await page.evaluate(() => {
      const connection = (navigator as Navigator & { connection: EventTarget }).connection;
      Object.defineProperty(connection, 'saveData', { configurable: true, value: true });
      connection.dispatchEvent(new Event('change'));
    });
    await expect(effect).toHaveAttribute('data-playing', 'static');
    const settings = page.getByRole('button', { name: 'Settings', exact: true });
    await settings.click();
    await page.getByRole('menuitemradio', { name: 'On', exact: true }).click();
    await hero.scrollIntoViewIfNeeded();
    await expect(effect).toHaveAttribute('data-playing', 'playing');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(effect).toHaveAttribute('data-playing', 'static');
    await expect(hero.getByRole('button', { name: 'Pause weather effects' })).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await settings.click();
    await page.getByRole('menuitemradio', { name: 'Off', exact: true }).click();
    await expect(effect).toHaveAttribute('data-playing', 'static');
  });

  test('landscape phones, zoom and stress specimens', async ({ page }, info) => {
    for (const width of [667, 812]) {
      await page.setViewportSize({ width, height: 375 });
      for (const path of ['/', '/assistant', '/map']) {
        await page.goto(path);
        await expect(page.getByRole('main')).toBeVisible();
        const geometry = await page.evaluate(() => {
          const root = document.documentElement;
          const header =
            document.querySelector('[data-app-header]')?.getBoundingClientRect().height ?? 0;
          const composer =
            document.querySelector('[data-assistant-composer]')?.getBoundingClientRect().height ??
            0;
          return {
            overflow: root.scrollWidth - root.clientWidth,
            chrome: (header + composer) / window.innerHeight,
          };
        });
        await page.screenshot({
          path: info.outputPath((path.slice(1) || 'dashboard') + '-' + width + '.png'),
        });
        expect.soft(geometry.overflow, path + ' page overflow at ' + width).toBeLessThanOrEqual(1);
        expect.soft(geometry.chrome, path + ' chrome share at ' + width).toBeLessThanOrEqual(0.37);
      }
    }
    await page.setViewportSize({ width: 640, height: 400 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 640,
      height: 400,
      deviceScaleFactor: 2,
      mobile: false,
    });
    for (const path of ['/', '/assistant', '/travel-planner', '/history']) {
      await page.goto(path);
      await expect(page.getByRole('main')).toBeVisible();
      await page.screenshot({
        path: info.outputPath((path.slice(1) || 'dashboard') + '-zoom.png'),
      });
      expect
        .soft(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        )
        .toBeLessThanOrEqual(1);
    }
    await cdp.send('Emulation.clearDeviceMetricsOverride');
    await page.setViewportSize({ width: 320, height: 256 });
    await page.goto('/assistant');
    const transcript = page.getByRole('region', { name: 'Conversation transcript' });
    await expect(transcript).toBeVisible();
    expect(await transcript.evaluate((node) => node.clientHeight)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      321,
    );
    await page.screenshot({ path: info.outputPath('assistant-empty-reflow.png') });
    if (!process.env.AUDIT_DEVELOPMENT) return;
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/dev/states');
    await page.getByText('Responsive stress samples', { exact: true }).click();
    await expect(
      page.getByRole('region', { name: 'Scrollable 50-message stress transcript' }),
    ).toBeVisible();
    await page.screenshot({ path: info.outputPath('stress-320.png') });
    const stress = await page.evaluate(() => {
      const root = document.documentElement;
      const offenders = [...document.querySelectorAll('main *')]
        .filter(
          (el) =>
            el.getBoundingClientRect().right > root.clientWidth + 1 &&
            !el.closest('[class*="overflow-x-auto"], [class*="overflow-hidden"]'),
        )
        .map((el) => ({
          node: el.tagName,
          classes: el.getAttribute('class'),
          right: Math.round(el.getBoundingClientRect().right),
        }))
        .sort((a, b) => b.right - a.right)
        .slice(0, 8);
      return { overflow: root.scrollWidth - root.clientWidth, offenders };
    });
    expect(stress.overflow, JSON.stringify(stress.offenders)).toBeLessThanOrEqual(1);
  });

  for (const state of ['offline', 'abort', '500', '429'] as const) {
    test('weather failure ' + state, async ({ page, context }, info) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await seedBrowser(page, 'dark');
      if (state === 'offline') await context.setOffline(true);
      await page.route('**/api/weather/overview?**', async (route) => {
        if (state === 'offline' || state === 'abort') return route.abort('internetdisconnected');
        const status = Number(state);
        return route.fulfill({
          status,
          json: {
            success: false,
            error: {
              code: status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR',
              message: 'Audit failure fixture',
            },
          },
          headers: {
            'access-control-allow-origin': new URL(page.url()).origin,
            ...(status === 429 ? { 'retry-after': '10' } : {}),
          },
        });
      });
      if (state === 'offline') await context.setOffline(false);
      await page.goto('/');
      if (state === 'offline') await context.setOffline(true);
      const locator =
        state === 'offline'
          ? page.getByText("You're offline", { exact: false }).first()
          : page.getByRole('button', { name: /Retry|Try again/i }).first();
      await expect(locator).toBeVisible({ timeout: 15_000 });
      await page.screenshot({ path: info.outputPath(state + '.png') });
      const result = await scan(page);
      await writeFile(
        runPath + '/results/error-' + state + '.json',
        JSON.stringify({
          runId: process.env.AUDIT_RUN_ID,
          route: 'dashboard',
          theme: 'dark',
          viewport: { width: 375, height: 812 },
          state,
          ready: true,
          ...result,
        }),
      );
      expect(result.violations.filter((item) => !item.allowlisted)).toEqual([]);
    });
  }
});
