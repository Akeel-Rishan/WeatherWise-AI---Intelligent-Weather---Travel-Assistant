import { Skeleton } from '@/components/ui/skeleton';
export function TripSkeleton({ visible = true }: { visible?: boolean }) {
  return (
    <div
      className={'grid gap-4 ' + (visible ? '' : 'invisible')}
      aria-busy="true"
      role="group"
      aria-label="Loading trip plan"
    >
      <div className="min-h-36 space-y-3 rounded-2xl border bg-card p-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-52 max-w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
      <div className="min-h-96 space-y-3 rounded-2xl border bg-card p-4">
        <Skeleton className="h-7 w-28" />
        {[1, 2, 3].map((row) => (
          <div key={row} className="grid gap-2 sm:grid-cols-4">
            {[1, 2, 3, 4].map((cell) => (
              <Skeleton className="h-24" key={cell} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
