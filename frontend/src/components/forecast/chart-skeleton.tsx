import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

import { chartControlsClass, chartHeightClass, ForecastPanel } from './forecast-layout';

export function ChartSkeleton() {
  return (
    <div
      className={cn(chartHeightClass, 'grid content-between gap-6 py-3 pr-2 pl-10')}
      aria-busy="true"
    >
      <Skeleton className="h-px w-full" />
      <Skeleton className="h-px w-full" />
      <Skeleton className="h-px w-full" />
      <Skeleton className="h-px w-full" />
    </div>
  );
}

export function ChartPanelSkeleton() {
  return (
    <ForecastPanel role="group" aria-busy="true" aria-label="Loading chart">
      <div className={chartControlsClass}>
        <Skeleton className="h-11 w-[9.75rem]" />
        <Skeleton className="h-11 w-[7.5rem]" />
      </div>
      <div className="mt-3">
        <ChartSkeleton />
      </div>
      <div className="flex min-h-8 items-center gap-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="grid min-h-10 content-center">
        <Skeleton className="h-3 w-48 max-w-full" />
      </div>
      <div className="flex min-h-10 items-center">
        <Skeleton className="h-3 w-32" />
      </div>
    </ForecastPanel>
  );
}
