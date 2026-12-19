'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const sections = [
  { href: '/history', label: 'Explorer' },
  { href: '/history/saved', label: 'Saved records' },
];

export function HistorySubnav() {
  const path = usePathname();
  return (
    <nav aria-label="Weather history" className="mb-5 flex gap-5 border-b sm:mb-6">
      {sections.map(({ href, label }) => {
        const active = path === href || (href === '/history/saved' && path.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-11 items-center border-b-2 px-1 text-sm font-medium',
              active
                ? 'border-brand-text text-brand-text'
                : 'border-transparent text-content-muted hover:text-foreground',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
