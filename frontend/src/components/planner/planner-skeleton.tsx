import { SkeletonBlock } from '@/components/ui/skeleton';
export const plannerChartHeight = 'h-[220px] md:h-[280px]';
export function PlannerSkeleton({ visible = true }: { visible?: boolean }) {
  return (
    <section
      aria-label="Loading activity plan"
      aria-busy="true"
      className={'grid min-w-0 gap-4 ' + (visible ? '' : 'invisible')}
    >
      <div className="min-h-45 rounded-2xl border bg-card p-4">
        <SkeletonBlock className="mb-4 h-8 w-48" />
        <SkeletonBlock className="h-5 w-full max-w-lg" />
      </div>
      <div className="min-h-60 rounded-2xl border bg-card p-4">
        <SkeletonBlock className="h-40 w-full" />
      </div>
      <div className={'rounded-2xl border bg-card p-4 ' + plannerChartHeight}>
        <SkeletonBlock className="size-full" />
      </div>
    </section>
  );
}
