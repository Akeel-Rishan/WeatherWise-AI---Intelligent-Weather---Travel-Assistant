import type { Page } from '@playwright/test';

export async function reflow(page: Page) {
  const original = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 256 });
  await page.waitForTimeout(250);
  const result = await page.evaluate(() => {
    const root = document.documentElement;
    return {
      width: root.clientWidth,
      scrollWidth: root.scrollWidth,
      offenders: [...document.querySelectorAll('main *')]
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          return (
            rect.width > 0 &&
            rect.right > root.clientWidth + 1 &&
            !el.closest('[class*="overflow-x-auto"], [class*="overflow-hidden"]')
          );
        })
        .slice(0, 12)
        .map((el) => el.tagName + ' ' + (el.getAttribute('class') ?? '').slice(0, 130)),
    };
  });
  if (original) await page.setViewportSize(original);
  return result;
}
