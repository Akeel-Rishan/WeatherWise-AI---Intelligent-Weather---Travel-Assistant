import type { Page } from '@playwright/test';

type Stop = {
  role: string;
  name: string;
  selector: string;
  obscured: boolean;
  indicator: boolean;
  tabindex: number;
  y: number;
};

export async function focusWalk(page: Page) {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo(0, 0);
  });
  const stops: Stop[] = [];
  const warnings: string[] = [];
  for (let i = 0; i < 200; i++) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const el = document.activeElement;
      if (!(el instanceof HTMLElement) || el === document.body) return null;
      const rect = el.getBoundingClientRect(),
        style = getComputedStyle(el);
      const visible = [...el.getClientRects()].some((fragment) => {
        const top = document.elementFromPoint(
          fragment.x + fragment.width / 2,
          fragment.y + fragment.height / 2,
        );
        return top && (el.contains(top) || top.closest('label')?.control === el);
      });
      const name =
        el.getAttribute('aria-label') ??
        el
          .getAttribute('aria-labelledby')
          ?.split(' ')
          .map((id) => document.getElementById(id)?.textContent)
          .join(' ') ??
        (el instanceof HTMLInputElement
          ? Array.from(el.labels ?? [])
              .map((label) => label.textContent)
              .join(' ')
          : null) ??
        el.textContent?.trim() ??
        '';
      const segments = [];
      for (
        let target: Element | null = el;
        target && target !== document.body;
        target = target.parentElement
      )
        segments.unshift(
          target.id
            ? '#' + target.id
            : target.localName +
                ':nth-child(' +
                ((target.parentElement
                  ? Array.from(target.parentElement.children).indexOf(target)
                  : 0) +
                  1) +
                ')',
        );
      return {
        role: el.getAttribute('role') ?? el.tagName.toLowerCase(),
        name: name.slice(0, 100),
        selector: segments.join(' > '),
        obscured: !visible,
        indicator: style.outlineStyle !== 'none' || style.boxShadow !== 'none',
        tabindex: el.tabIndex,
        y: rect.top + window.scrollY,
        body: false,
      };
    });
    if (!stop) {
      if (!stops.length) warnings.push('Focus was not inside the page after the first Tab.');
      else if (i < 2) warnings.push('Focus returned to the browser after only one stop.');
      break;
    }
    if (stops.some((item) => item.selector === stop.selector)) {
      if (stops[0]?.selector !== stop.selector) warnings.push('Focus cycled inside the page.');
      break;
    }
    if (stop.obscured) warnings.push('Obscured: ' + (stop.name || stop.selector));
    if (!stop.indicator) warnings.push('Missing focus indicator: ' + (stop.name || stop.selector));
    if (!stop.name && !['div', 'iframe', 'section'].includes(stop.role))
      warnings.push('Unnamed: ' + stop.selector);
    if (stop.tabindex > 0) warnings.push('Positive tabindex: ' + stop.selector);
    const previous = stops.at(-1);
    if (previous && previous.y - stop.y > (page.viewportSize()?.height ?? 1000))
      warnings.push('Focus moved backward more than one viewport.');
    stops.push(stop);
  }
  if (stops.length && !stops[0].name.includes('Skip to main'))
    warnings.push('Skip link was not the first stop.');
  return { count: stops.length, first: stops.slice(0, 5), warnings: [...new Set(warnings)] };
}
