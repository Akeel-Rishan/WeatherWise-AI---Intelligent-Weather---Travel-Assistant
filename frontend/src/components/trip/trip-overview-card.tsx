import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { TripOverview } from '@/types/trip';
import { ApiError } from '@/types/api';
export const overviewHeight = 'min-h-36';
export function TripOverviewCard({
  data,
  error,
  onRetry,
  online,
}: {
  data?: TripOverview;
  error: Error | null;
  onRetry: () => void;
  online: boolean;
}) {
  if (!online || (error instanceof ApiError && [502, 504].includes(error.status ?? 0))) return null;
  return (
    <section
      aria-label="Trip overview"
      className={'space-y-3 rounded-2xl border bg-card p-4 sm:p-5 ' + overviewHeight}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">Trip overview</h2>
        {data && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="min-h-11 rounded-full px-2 text-xs font-medium text-content-muted">
                {data.mode === 'ai' ? 'AI-generated' : 'Auto summary'}
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {data.mode === 'ai'
                ? 'Generated from the forecast and checked against the source data.'
                : 'Built directly from the forecast.'}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      {data ? (
        <p className="wrap-anywhere leading-relaxed">{data.overview.text}</p>
      ) : error ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-content-muted">
          Overview unavailable.
          <Button variant="outline" className="min-h-11" onClick={onRetry}>
            Retry overview
          </Button>
        </div>
      ) : (
        <div aria-label="Preparing trip overview" className="grid gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      )}
    </section>
  );
}
