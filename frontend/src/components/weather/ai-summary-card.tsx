'use client';
import { ArrowUpRight, Info, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAiSummary } from '@/hooks/use-ai-summary';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { useNow } from '@/hooks/use-now';
import { formatRelativeTime } from '@/lib/relative-time';
import { summaryTipIcons } from '@/lib/summary/tip-icons';
import { cn } from '@/lib/utils';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';
import type { AiSummary } from '@/types/summary';
import type { WeatherOverview } from '@/types/weather';
import {
  AiSummarySkeleton,
  SUMMARY_CARD_MIN_HEIGHT,
  summaryCardSurface,
} from './ai-summary-skeleton';
import { SavedDataBadge } from './last-updated';
import { SummaryRetryRow } from './summary-retry-row';

const questions = {
  morning: 'How does today look hour by hour?',
  afternoon: 'How does the rest of today look?',
  evening: 'What should I expect tonight and tomorrow?',
  night: 'How does tonight and tomorrow morning look?',
};
const checked =
  'Written by AI from the forecast data. Figures and times are checked against the data before they appear.';

export function AiSummaryCard({ data, updating = false }: { data: AiSummary; updating?: boolean }) {
  const now = useNow();
  const id = useId();
  const isAi = data.mode === 'ai';
  const details =
    isAi && data.grounding.status === 'verified' ? checked : 'Generated from the forecast data.';
  return (
    <section
      aria-labelledby={id}
      aria-busy={updating || undefined}
      className={cn(summaryCardSurface, SUMMARY_CARD_MIN_HEIGHT, 'relative overflow-hidden')}
    >
      {updating && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-0.5 bg-primary/70 motion-safe:animate-pulse"
        />
      )}
      <header className="flex flex-wrap items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-primary/15 bg-primary/10 text-brand-text">
          <Sparkles className="size-4" aria-hidden="true" />
        </span>
        <div className="mr-auto">
          <p className="text-xs text-content-muted">Weather summary</p>
          <h2 id={id} className="text-base font-semibold">
            {data.title}
          </h2>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="min-h-10 rounded-full px-1 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="rounded-full border bg-muted px-2.5 py-1 text-xs font-semibold">
                {isAi ? 'AI-generated' : 'Auto summary'}
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent>
            {isAi ? details : 'Generated directly from the forecast data'}
          </TooltipContent>
        </Tooltip>
      </header>
      <div
        className={cn(
          'mt-3 motion-safe:transition-opacity motion-safe:duration-150',
          updating && 'opacity-65',
        )}
      >
        <p
          key={data.generatedAt}
          className="max-w-prose text-sm leading-relaxed wrap-anywhere motion-safe:animate-[summary-fade_160ms_ease-out] sm:text-base"
        >
          {data.summary.text}
        </p>
        {data.tips.length > 0 && (
          <ul aria-label="Weather tips" className="mt-3 flex flex-wrap gap-2">
            {data.tips.map((tip) => {
              const Icon = summaryTipIcons[tip.kind];
              return (
                <li
                  key={tip.id}
                  className="flex max-w-full items-start gap-1.5 rounded-xl border bg-muted/40 px-2.5 py-1.5 text-xs leading-snug"
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-brand-text" />
                  <span>{tip.text}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <footer className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-content-muted">
        <span>
          Based on forecast data updated{' '}
          <time dateTime={data.basis.fetchedAt}>
            {formatRelativeTime(data.basis.fetchedAt, now)}
          </time>
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="grid size-10 shrink-0 place-items-center rounded-md focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="About this summary"
            >
              <Info aria-hidden="true" className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-64">{details}</TooltipContent>
        </Tooltip>
        {data.basis.stale && (
          <SavedDataBadge absolute={new Date(data.basis.fetchedAt).toLocaleString()} />
        )}
        <Link
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-md font-semibold text-brand-text hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          href={'/assistant?q=' + encodeURIComponent(questions[data.period])}
        >
          Ask a follow-up <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </footer>
    </section>
  );
}

export function AiSummarySection({
  location,
  overview,
  ready,
  online,
}: {
  location: Location;
  overview: WeatherOverview;
  ready: boolean;
  online: boolean;
}) {
  const { query, enabled } = useAiSummary(location, overview, ready, online);
  const visible = useDelayedLoading(!enabled || query.isPending);
  if (!online) return null;
  if (!enabled || query.isPending || (visible && query.data && !query.isPlaceholderData))
    return <AiSummarySkeleton visible={visible} />;
  if (query.data)
    return (
      <AiSummaryCard data={query.data} updating={query.isPlaceholderData && query.isFetching} />
    );
  if (query.error instanceof ApiError && (query.error.status === 502 || query.error.status === 504))
    return null;
  return (
    <SummaryRetryRow
      error={query.error}
      busy={query.isFetching}
      onRetry={() => void query.refetch()}
    />
  );
}
