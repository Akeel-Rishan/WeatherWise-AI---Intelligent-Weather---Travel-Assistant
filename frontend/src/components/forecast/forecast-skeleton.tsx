import { Skeleton } from '@/components/ui/skeleton';

import { ChartPanelSkeleton } from './chart-skeleton';
import { DailyCardsSkeleton } from './daily-forecast-cards';
import { ForecastPanel, forecastHeadingId, timelineHeaderClass } from './forecast-layout';
import { TimelineTrackSkeleton } from './hourly-timeline';

export function ForecastSkeleton() {
  return (
    <section
      aria-labelledby={forecastHeadingId}
      aria-busy="true"
      className="grid min-w-0 gap-3 sm:gap-4"
    >
      <h2 id={forecastHeadingId} className="text-lg font-semibold">
        Forecast
      </h2>
      <div role="status" aria-label="Loading forecast" className="grid min-w-0 gap-3 sm:gap-4">
        <ForecastPanel aria-hidden="true">
          <div className={timelineHeaderClass}>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="hidden h-10 w-[5.25rem] md:block" />
          </div>
          <TimelineTrackSkeleton />
        </ForecastPanel>
        <ForecastPanel aria-hidden="true">
          <div className="flex min-h-11 items-center">
            <Skeleton className="h-4 w-24" />
          </div>
          <DailyCardsSkeleton />
          <div className="flex min-h-7 items-end">
            <Skeleton className="h-3 w-44" />
          </div>
        </ForecastPanel>
        <ChartPanelSkeleton />
      </div>
    </section>
  );
}
