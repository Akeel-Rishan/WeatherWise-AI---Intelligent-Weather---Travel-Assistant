'use client';

import { Database, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useNow } from '@/hooks/use-now';
import { formatRelativeTime } from '@/lib/relative-time';
import { cn } from '@/lib/utils';
import type { WeatherMeta } from '@/types/weather';

export function RefreshWeatherButton({
  fetching,
  onRefresh,
}: {
  fetching: boolean;
  onRefresh: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 rounded-xl text-content-muted"
          aria-label="Refresh weather"
          aria-busy={fetching}
          aria-disabled={fetching}
          onClick={() => {
            if (!fetching) onRefresh();
          }}
        >
          <RefreshCw
            aria-hidden="true"
            className={cn('size-4', fetching && 'motion-safe:animate-spin')}
          />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Refresh weather</TooltipContent>
    </Tooltip>
  );
}

export function SavedDataBadge({ absolute }: { absolute: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="ml-auto inline-flex min-h-10 items-center rounded-md">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-weather-sunny/35 bg-weather-sunny/10 px-2.5 py-1 text-xs font-semibold text-weather-sunny">
            <Database aria-hidden="true" className="size-3" /> Saved data
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">
        Live weather is temporarily unavailable. Showing the last saved data from {absolute}.
      </TooltipContent>
    </Tooltip>
  );
}

export function LastUpdated({
  meta,
  hideSavedBadge = false,
  label = 'Updated',
}: {
  meta: Pick<WeatherMeta, 'fetchedAt' | 'stale'> & { source: string };
  hideSavedBadge?: boolean;
  label?: string;
}) {
  const now = useNow(30_000);
  const absolute = new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(meta.fetchedAt));
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="inline-flex min-h-10 items-center rounded-md text-xs tabular-nums"
          >
            <time dateTime={meta.fetchedAt}>
              {label} {formatRelativeTime(meta.fetchedAt, now)}
            </time>
          </button>
        </TooltipTrigger>
        <TooltipContent>Retrieved {absolute} in your local time.</TooltipContent>
      </Tooltip>
      <span aria-hidden="true">·</span>
      <span>{meta.source}</span>
      {meta.stale && !hideSavedBadge && <SavedDataBadge absolute={absolute} />}
    </>
  );
}
