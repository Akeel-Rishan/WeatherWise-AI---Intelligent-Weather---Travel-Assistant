'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

type Section = { id: string; title: string };
export function PageToc({ sections }: { sections: readonly Section[] }) {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.slice(1);
      if (sections.some(({ id }) => id === hash)) setActive(hash);
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? undefined
        : new IntersectionObserver(
            (entries) => {
              const visible = entries
                .filter((entry) => entry.isIntersecting)
                .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
              if (visible[0]) setActive(visible[0].target.id);
            },
            { rootMargin: '-80px 0px -55% 0px' },
          );
    for (const { id } of sections) {
      const section = document.getElementById(id);
      if (section) observer?.observe(section);
    }
    return () => {
      observer?.disconnect();
      window.removeEventListener('hashchange', syncHash);
    };
  }, [sections]);
  return (
    <nav
      aria-label="On this page"
      className="about-toc sticky top-24 hidden self-start border-l pl-3 lg:block"
    >
      <p className="mb-2 pl-2 text-sm font-semibold">On this page</p>
      <ul className="space-y-0.5">
        {sections.map(({ id, title }) => (
          <li key={id}>
            <a
              href={'#' + id}
              aria-current={active === id ? 'location' : undefined}
              className={cn(
                'block rounded-md border-l-2 border-transparent px-2 py-2 text-sm leading-5 text-content-muted hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                active === id && 'border-primary bg-accent font-semibold text-brand-text',
              )}
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
