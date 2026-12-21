import type { Page } from '@playwright/test';

export async function reducedMotion(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  const result = await page.evaluate(() => ({
    running: document.getAnimations().flatMap((animation) => {
      const effect = animation.effect;
      if (
        !(effect instanceof KeyframeEffect) ||
        animation.playState !== 'running' ||
        effect.target?.closest('[data-essential-motion]')
      )
        return [];
      return Number(effect.getTiming().duration) > 100
        ? [effect.target?.className.toString() ?? 'animation']
        : [];
    }),
    scroll: getComputedStyle(document.documentElement).scrollBehavior,
    effects: [...document.querySelectorAll('[data-weather-fx]')].map((el) =>
      el.getAttribute('data-playing'),
    ),
    charts: [...document.querySelectorAll('[data-chart-motion]')].map((el) =>
      el.getAttribute('data-chart-motion'),
    ),
  }));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  return result;
}
