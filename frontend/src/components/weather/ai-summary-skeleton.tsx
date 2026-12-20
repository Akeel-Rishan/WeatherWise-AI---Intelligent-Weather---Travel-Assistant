import { SkeletonBlock } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export const SUMMARY_CARD_MIN_HEIGHT = 'min-h-[340px] sm:min-h-[242px] lg:min-h-[222px]';
export const summaryCardSurface = 'min-w-0 rounded-2xl border bg-card px-4 py-4 shadow-xs sm:px-5';

export function AiSummarySkeleton({ visible = true }: { visible?: boolean }) {
  return (
    <section
      aria-label="Loading weather summary"
      aria-busy="true"
      className={cn(summaryCardSurface, SUMMARY_CARD_MIN_HEIGHT, !visible && 'invisible')}
    >
      <div className="flex items-center gap-2">
        <SkeletonBlock className="size-9 rounded-xl" />
        <SkeletonBlock className="h-4 w-28" />
        <SkeletonBlock className="ml-auto h-5 w-24 rounded-full" />
      </div>
      <div className="mt-4 grid gap-3" aria-hidden="true">
        <SkeletonBlock className="h-3 w-full max-w-lg" />
        <SkeletonBlock className="h-3 w-11/12 max-w-md" />
        <SkeletonBlock className="h-3 w-4/5 max-w-xs" />
        <div className="flex gap-2">
          <SkeletonBlock className="h-8 w-24 rounded-full" />
          <SkeletonBlock className="h-8 w-28 rounded-full" />
        </div>
        <SkeletonBlock className="h-3 w-36" />
      </div>
    </section>
  );
}
