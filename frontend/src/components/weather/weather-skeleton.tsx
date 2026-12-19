import { Skeleton } from '@/components/ui/skeleton';

import {
  heroChipClass,
  WeatherGridLayout,
  WeatherHeroLayout,
  WeatherStatSurface,
} from './weather-layout';

const spans = ['', '', 'md:col-span-2', '', 'md:col-span-2', '', '', '', 'col-span-2'];

export function WeatherSkeleton({ label = 'Loading weather' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="grid gap-4 sm:gap-6">
      <WeatherHeroLayout
        aria-hidden="true"
        header={
          <>
            <Skeleton className="size-9 shrink-0 rounded-xl sm:size-10" />
            <div className="mr-auto grid gap-1.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-28" />
            </div>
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
          <div className="flex items-center gap-3 lg:gap-6">
            <Skeleton className="size-16 shrink-0 rounded-full sm:size-20 lg:size-[clamp(6rem,10vw,9rem)]" />
            <div className="grid gap-2">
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
      <section aria-hidden="true">
        <h2 className="mb-3 text-base font-semibold sm:mb-4 sm:text-lg">
          <Skeleton className="inline-block h-4 w-28 align-middle" />
        </h2>
        <WeatherGridLayout>
          {spans.map((span, index) => (
            <WeatherStatSurface key={index} className={span}>
              <div className="flex min-h-12 items-center justify-between">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="size-4 rounded-full" />
              </div>
              <Skeleton className="h-7 w-14" />
              <Skeleton className="mt-2 h-3 w-20" />
              {[1, 4, 7, 8].includes(index) && <Skeleton className="mt-auto h-1.5 rounded-full" />}
            </WeatherStatSurface>
          ))}
        </WeatherGridLayout>
      </section>
      <span className="sr-only">{label}…</span>
    </div>
  );
}
