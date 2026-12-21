import type { Page } from '@playwright/test';

export async function targetSize(page: Page) {
  return page.evaluate(() => {
    const controls = [
      ...document.querySelectorAll<HTMLElement>(
        'a[href],button,input,select,textarea,[role=button],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=option],[role=menuitem]',
      ),
    ].flatMap((el) => {
      if (
        el.closest('[inert], [aria-hidden="true"]') ||
        el.matches(':disabled') ||
        (el.matches('a.sr-only') && !el.matches(':focus'))
      )
        return [];
      const label =
        el instanceof HTMLInputElement && ['checkbox', 'radio'].includes(el.type)
          ? [...(el.labels ?? [])].find((node) => node.offsetWidth > 0 && node.offsetHeight > 0)
          : undefined;
      const r = (label ?? el).getBoundingClientRect();
      if (
        !r.width ||
        !r.height ||
        getComputedStyle(el).visibility === 'hidden' ||
        (el.matches('a') && el.closest('p'))
      )
        return [];
      return [
        {
          x: r.x + r.width / 2,
          y: r.y + r.height / 2,
          width: r.width,
          height: r.height,
          name: (
            el.getAttribute('aria-label') ??
            label?.textContent?.trim() ??
            el.textContent?.trim() ??
            el.tagName
          ).slice(0, 80),
        },
      ];
    });
    const small = controls.filter((item) => Math.min(item.width, item.height) < 44);
    return {
      under44: small.map(({ name, width, height }) => ({ name, width, height })),
      under24: small
        .filter(
          (item) =>
            Math.min(item.width, item.height) < 24 &&
            controls.some((other) => {
              if (item === other) return false;
              const dx = Math.max(0, Math.abs(item.x - other.x) - Math.max(12, other.width / 2));
              const dy = Math.max(0, Math.abs(item.y - other.y) - Math.max(12, other.height / 2));
              return Math.hypot(dx, dy) < 12;
            }),
        )
        .map(({ name, width, height }) => ({ name, width, height })),
    };
  });
}
