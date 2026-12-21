import { chartHeightClass } from '@/components/forecast/forecast-layout';
import { Card } from '@/components/ui/card';
import { SkeletonBlock, SkeletonText } from '@/components/ui/skeleton';
import { WeatherStatSurface } from '@/components/weather/weather-layout';
import { cn } from '@/lib/utils';

import {
  chartPanelSize,
  chartTitleSize,
  chartsGridSize,
  formGrid,
  resultsHeaderSize,
  resultsStack,
  statsGridSize,
  summarySize,
} from './history-layout';

export function ExplorerSkeleton({
  withForm = false,
  visible = true,
  rows = 15,
  withHeader = true,
}: {
  withForm?: boolean;
  visible?: boolean;
  rows?: number;
  withHeader?: boolean;
}) {
  return (
    <section
      role="group"
      aria-busy="true"
      aria-label="Loading weather history"
      className={resultsStack}
      style={{ visibility: visible ? 'visible' : 'hidden' }}
    >
      <span className="sr-only">Loading weather history</span>
      {withForm && (
        <Card className="min-w-0 gap-3 rounded-2xl p-4 sm:p-5">
          <div className={formGrid}>
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="grid gap-2">
                <SkeletonBlock className="h-4 w-20" />
                <SkeletonBlock className="h-11 w-full" />
              </div>
            ))}
          </div>
          <SkeletonBlock className="h-10 w-3/4" />
          <SkeletonBlock className="h-3 w-24" />
        </Card>
      )}
      {withHeader && (
        <Card className={cn(resultsHeaderSize, 'justify-center rounded-2xl p-4 sm:p-5')}>
          <SkeletonText widths={['w-36', 'w-52', 'w-32']} />
        </Card>
      )}
      <Card className={cn(summarySize, 'justify-center rounded-2xl p-4 sm:p-5')}>
        <SkeletonText widths={['w-full', 'w-3/4']} />
      </Card>
      <div className={statsGridSize}>
        {Array.from({ length: 6 }, (_, index) => (
          <WeatherStatSurface key={index}>
            <SkeletonBlock className="mt-4 h-4 w-2/3" />
            <SkeletonBlock className="mt-4 h-8 w-1/2" />
            <SkeletonText className="mt-3" />
          </WeatherStatSurface>
        ))}
      </div>
      <div className={chartsGridSize}>
        {Array.from({ length: 2 }, (_, index) => (
          <Card key={index} className={chartPanelSize}>
            <div className={chartTitleSize}>
              <SkeletonBlock className="h-4 w-32" />
            </div>
            <div className={cn(chartHeightClass, 'grid content-around pl-10')}>
              {[1, 2, 3, 4].map((line) => (
                <SkeletonBlock key={line} className="h-px w-full" />
              ))}
            </div>
            <div className="grid h-16 content-center">
              <SkeletonText widths={['w-1/2', 'w-2/3']} />
            </div>
            <div className="flex min-h-10 items-center">
              <SkeletonBlock className="h-3 w-32" />
            </div>
          </Card>
        ))}
      </div>
      <Card className="min-w-0 gap-0 rounded-2xl p-4 sm:p-5">
        <SkeletonBlock className="mb-3 h-5 w-32" />
        <div className="divide-y">
          {Array.from({ length: Math.min(rows, 15) + 1 }, (_, index) => (
            <div key={index} className="flex h-11 items-center gap-4">
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="h-3 w-2/3" />
            </div>
          ))}
        </div>
        {rows > 15 && <SkeletonBlock className="mt-2 h-10 w-40 self-end" />}
      </Card>
    </section>
  );
}
