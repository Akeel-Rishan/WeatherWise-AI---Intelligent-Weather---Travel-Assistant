import { SkeletonBlock } from '@/components/ui/skeleton';
import { MAP_HEIGHT } from '@/lib/map/constants';
import { cn } from '@/lib/utils';

export function MapSkeleton({ variant = 'full' }: { variant?: keyof typeof MAP_HEIGHT }) {
  return (
    <div
      role="status"
      aria-label="Loading map"
      className={cn(
        'relative isolate min-w-0 overflow-hidden rounded-2xl border bg-muted',
        MAP_HEIGHT[variant],
      )}
    >
      <SkeletonBlock className="absolute inset-0 h-full w-full rounded-none" />
      <span className="absolute inset-0 grid place-items-center text-sm font-medium text-content-muted">
        Loading map…
      </span>
    </div>
  );
}
