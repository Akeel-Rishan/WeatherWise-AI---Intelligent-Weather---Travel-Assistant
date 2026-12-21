import type { Page } from '@playwright/test';

export async function forcedColors(page: Page, file?: string) {
  await page.emulateMedia({ forcedColors: 'active', contrast: 'more' });
  await page.keyboard.press('Tab');
  const outcome = await page.evaluate(() => {
    const focus = document.activeElement;
    const outline = focus ? getComputedStyle(focus).outlineStyle : 'none';
    const withoutBoundary = [
      ...document.querySelectorAll<HTMLElement>('button,input,select,[data-slot=card]'),
    ]
      .filter(
        (el) =>
          el.offsetWidth > 0 &&
          !el.closest('[aria-hidden=true]') &&
          getComputedStyle(el).visibility === 'visible',
      )
      .filter((el) => {
        const s = getComputedStyle(el);
        return parseFloat(s.borderTopWidth) === 0 && s.outlineStyle === 'none';
      })
      .slice(0, 20)
      .map((el) =>
        (el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName).slice(0, 70),
      );
    return { outline, withoutBoundary };
  });
  if (file) await page.screenshot({ path: file, animations: 'disabled' });
  await page.emulateMedia({ forcedColors: 'none', contrast: 'no-preference' });
  return outcome;
}
