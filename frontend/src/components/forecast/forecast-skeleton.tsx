import { useId } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import { ChartPanelSkeleton } from './chart-skeleton';
import { DailyCardsSkeleton } from './daily-forecast-cards';
import { ForecastPanel, timelineHeaderClass } from './forecast-layout';
import { TimelineTrackSkeleton } from './hourly-timeline';

export function ForecastSkeleton({ title = 'Forecast' }: { title?: string } = {}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} aria-busy="true" className="grid min-w-0 gap-3 sm:gap-4">
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      <span className="sr-only">Loading forecast</span>
      <div aria-hidden="true" className="grid min-w-0 gap-3 sm:gap-4">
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
