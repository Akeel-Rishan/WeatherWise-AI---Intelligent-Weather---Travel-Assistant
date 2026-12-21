import type { Page } from '@playwright/test';

export async function landmarks(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector('main');
    const headings = [...(main ?? document).querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(
      (el) => el.getClientRects().length,
    );
    const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
    return {
      title: document.title,
      lang: document.documentElement.lang,
      mains: document.querySelectorAll('main,[role=main]').length,
      h1s: headings.filter((el) => el.tagName === 'H1').length,
      skipped: headings.flatMap((el, i) =>
        i && Number(el.tagName[1]) > Number(headings[i - 1].tagName[1]) + 1
          ? [el.textContent?.trim()]
          : [],
      ),
      banner: document.querySelectorAll('header:not(main header),[role=banner]').length,
      footer: document.querySelectorAll('footer,[role=contentinfo]').length,
      unlabelledNav: [...document.querySelectorAll('nav')].filter(
        (el) =>
          el.getClientRects().length &&
          !el.getAttribute('aria-label') &&
          !el.getAttribute('aria-labelledby'),
      ).length,
      ids: [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))],
      zoomRestricted: /user-scalable\s*=\s*no|maximum-scale\s*=/i.test(
        document.querySelector('meta[name=viewport]')?.getAttribute('content') ?? '',
      ),
    };
  });
}
