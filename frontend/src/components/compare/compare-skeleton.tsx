import { SkeletonBlock } from '@/components/ui/skeleton';
export const compareChartHeight = 'h-[220px] md:h-[280px]';
export function CompareSkeleton({ visible = true }: { visible?: boolean }) {
  return (
    <section
      aria-label="Loading destination comparison"
      aria-busy="true"
      className={'grid min-w-0 gap-4 ' + (visible ? '' : 'invisible')}
    >
      {[
        ['min-h-56', 'w-48'],
        ['min-h-56', 'w-36'],
        ['min-h-64', 'w-60'],
      ].map(([height, width]) => (
        <div
          key={height + width}
          className={height + ' grid content-start gap-4 rounded-2xl border bg-card p-5'}
        >
          <SkeletonBlock className={'h-6 max-w-full ' + width} />
          <SkeletonBlock className="h-24 w-full" />
        </div>
      ))}
    </section>
  );
}
