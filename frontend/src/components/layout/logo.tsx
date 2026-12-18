import { CloudSun } from 'lucide-react';
import Link from 'next/link';

import { cn } from '@/lib/utils';

export function Logo({
  collapsed = false,
  compact = false,
  onNavigate,
}: {
  collapsed?: boolean;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href="/"
      aria-label="WeatherWise AI home"
      onClick={onNavigate}
      className="inline-flex min-h-10 shrink-0 items-center gap-2.5 rounded-xl"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-primary to-logo-end text-primary-foreground">
        <CloudSun aria-hidden="true" className="size-5" />
      </span>
      {!collapsed && (
        <span
          className={cn(
            'text-[0.9375rem] font-semibold tracking-tight whitespace-nowrap',
            compact && 'max-[374px]:sr-only',
          )}
        >
          WeatherWise <span className="brand-wordmark">AI</span>
        </span>
      )}
    </Link>
  );
}
