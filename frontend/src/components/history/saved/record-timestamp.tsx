'use client';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useNow } from '@/hooks/use-now';
import { formatRelativeTime } from '@/lib/relative-time';
import { cn } from '@/lib/utils';

export function RecordTimestamp({
  instant,
  label,
  highlight = false,
}: {
  instant: string;
  label?: string;
  highlight?: boolean;
}) {
  const now = useNow(30_000);
  const absolute = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'long' }).format(
    new Date(instant),
  );
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            'relative z-10 min-h-10 rounded-sm text-left underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring',
            highlight && 'motion-safe:animate-[pulse_var(--motion-slow)_var(--ease-out)_1]',
          )}
        >
          <time dateTime={instant} suppressHydrationWarning>
            {label && `${label} `}
            {formatRelativeTime(instant, now)}
          </time>
        </button>
      </TooltipTrigger>
      <TooltipContent>{absolute}</TooltipContent>
    </Tooltip>
  );
}
