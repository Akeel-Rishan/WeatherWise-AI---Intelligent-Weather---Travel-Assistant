'use client';

import { useEffect } from 'react';

export function useShellInsets(assistant: boolean) {
  useEffect(() => {
    const root = document.documentElement;
    const header = document.querySelector<HTMLElement>('[data-app-header]');
    const composer = assistant
      ? document.querySelector<HTMLElement>('[data-assistant-composer]')
      : null;
    const measure = () => {
      const top =
        header && getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
      root.style.setProperty('--shell-top', top + 'px');
      root.style.setProperty('--shell-bottom', (composer?.offsetHeight ?? 0) + 'px');
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (header) observer?.observe(header);
    if (composer) observer?.observe(composer);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
      root.style.removeProperty('--shell-top');
      root.style.removeProperty('--shell-bottom');
    };
  }, [assistant]);
}
