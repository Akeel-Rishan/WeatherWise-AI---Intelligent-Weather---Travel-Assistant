import type { Page } from '@playwright/test';

export async function liveRegions(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('[aria-live], [role=status], [role=alert], [role=log]')]
      .filter((el) => !el.closest('[aria-hidden=true]') && getComputedStyle(el).display !== 'none')
      .map((el) => ({
        role: el.getAttribute('role'),
        live: el.getAttribute('aria-live'),
        id: el.id,
        text: el.textContent?.trim().slice(0, 140),
        local: !!el.closest('main'),
      })),
  );
}
