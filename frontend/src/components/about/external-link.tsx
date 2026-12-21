import { ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function ExternalLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'about-external-link inline min-w-0 wrap-anywhere rounded-sm font-medium text-brand-text underline decoration-current/45 underline-offset-4 hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      {children} <ArrowUpRight aria-hidden="true" className="inline size-3.5 align-text-bottom" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
