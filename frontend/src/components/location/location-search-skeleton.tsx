import { SkeletonBlock, SkeletonCircle, SkeletonText } from '@/components/ui/skeleton';

export const locationResultRowClass =
  'flex h-12 min-w-0 items-center gap-2 rounded-lg px-2.5 sm:gap-3';

export function LocationRowsSkeleton() {
  return (
    <div
      role="group"
      aria-busy="true"
      aria-label="Loading locations"
      data-testid="location-search-skeleton"
      className="grid gap-1"
    >
      {[0, 1, 2].map((row) => (
        <div key={row} className={locationResultRowClass}>
          <SkeletonCircle className="size-6" />
          <SkeletonText className="flex-1" widths={['w-2/5', 'w-1/3']} />
        </div>
      ))}
    </div>
  );
}

export const locationChipClass =
  'h-auto min-h-11 max-w-full justify-start rounded-xl px-3 py-2 text-left';

export function LocationChipSkeleton() {
  return (
    <div
      className={`inline-flex items-center gap-2 bg-secondary ${locationChipClass}`}
      role="group"
      aria-busy="true"
      aria-label="Loading selected location"
    >
      <SkeletonCircle className="size-5" />
      <SkeletonBlock className="h-4 w-24" />
    </div>
  );
}
