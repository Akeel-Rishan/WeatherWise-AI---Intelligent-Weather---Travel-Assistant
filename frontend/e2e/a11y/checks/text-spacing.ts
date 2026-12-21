import type { Page } from '@playwright/test';

export async function textSpacing(page: Page) {
  const sheet = await page.addStyleTag({
    content:
      'main * {line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important} main p {margin-bottom:2em!important}',
  });
  const found = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        'main button, main label, main h1, main h2, main h3, main p, main span.truncate',
      ),
    ]
      .filter((el) => {
        const style = getComputedStyle(el);
        return (
          !!el.textContent?.trim() &&
          !!el.offsetWidth &&
          ['hidden', 'clip'].includes(style.overflowX) &&
          (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) &&
          !el.hasAttribute('title') &&
          !el.closest('[title]')
        );
      })
      .slice(0, 30)
      .map((el) => el.textContent?.trim().slice(0, 80)),
  );
  await sheet.evaluate((node) => node.parentNode?.removeChild(node));
  return found;
}
