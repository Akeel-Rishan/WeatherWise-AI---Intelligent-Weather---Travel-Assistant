import { SkeletonBlock as Skeleton, SkeletonCircle, SkeletonText } from '@/components/ui/skeleton';
import { AiSummarySkeleton } from './ai-summary-skeleton';

import {
  heroChipClass,
  statFullRowClass,
  statWideClass,
  statsHeadingClass,
  WeatherGridLayout,
  WeatherHeroLayout,
  WeatherStatSurface,
} from './weather-layout';

const spans = ['', '', statWideClass, '', statWideClass, '', '', '', statFullRowClass];

export function WeatherSkeleton({ showSummary = false }: { showSummary?: boolean } = {}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading current weather and details"
      className="grid gap-4 sm:gap-6"
    >
      <HeroSkeleton />
      {showSummary && <AiSummarySkeleton />}
      <StatsSkeleton />
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <WeatherHeroLayout
      aria-hidden="true"
      header={
        <>
          <Skeleton className="size-9 shrink-0 rounded-xl sm:size-10" />
          <SkeletonText className="mr-auto" widths={['w-24', 'w-28']} />
          <Skeleton className="h-8 w-10 rounded-xl" />
          <Skeleton className="size-8 rounded-xl" />
        </>
      }
      reading={
        <>
          <div className="grid gap-1.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="mt-3 h-[clamp(3.75rem,7vw,5.75rem)] w-32 lg:w-40" />
          <Skeleton className="mt-2 h-4 w-24" />
        </>
      }
      condition={
        <div className="flex items-center gap-3 sm:gap-4">
          <SkeletonCircle className="size-14 sm:size-16 lg:size-20" />
          <div className="grid gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
      }
      chips={Array.from({ length: 3 }, (_, index) => (
        <li key={index} className={heroChipClass}>
          <Skeleton className="size-4 shrink-0 rounded-sm" />
          <div className="grid gap-1">
            <Skeleton className="h-2.5 w-12" />
            <Skeleton className="h-3.5 w-14" />
          </div>
        </li>
      ))}
      footer={<Skeleton className="h-3 w-44" />}
    />
  );
}

export function StatsSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading weather details">
      <div className={statsHeadingClass}>
        <Skeleton className="inline-block h-4 w-28 align-middle" />
      </div>
      <WeatherGridLayout>
        {spans.map((span, index) => (
          <WeatherStatSurface key={index} className={span}>
            <div className="flex min-h-12 items-center justify-between">
              <Skeleton className="h-3 w-16" />
              <SkeletonCircle className="size-4" />
            </div>
            <Skeleton className="h-7 w-14" />
            <Skeleton className="mt-2 h-3 w-20" />
            {[1, 4, 7, 8].includes(index) && <Skeleton className="mt-auto h-1.5 rounded-full" />}
          </WeatherStatSurface>
        ))}
      </WeatherGridLayout>
    </section>
  );
}
