import { Card } from '@/components/ui/card';
import { SkeletonBlock, SkeletonText } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

import { cardRowSize, savedStack, tableRowSize } from './saved-layout';

export function ListSkeleton({
  toolbar = false,
  visible = true,
  count = 10,
}: {
  toolbar?: boolean;
  visible?: boolean;
  count?: number;
}) {
  const rows = Array.from({ length: count }, (_, index) => index);
  return (
    <section
      aria-label="Loading saved records"
      aria-busy="true"
      className={savedStack}
      style={{ visibility: visible ? 'visible' : 'hidden' }}
    >
      {toolbar && (
        <Card className="gap-3 rounded-2xl p-4">
          <SkeletonBlock className="h-11 w-full sm:w-2/3" />
          <SkeletonBlock className="h-3.5 w-36" />
        </Card>
      )}
      <Card className="hidden gap-0 overflow-hidden rounded-2xl py-0 md:block">
        <div className="grid h-11 grid-cols-7 items-center gap-4 bg-muted/50 px-3">
          {[1, 2, 3, 4, 5, 6, 7].map((item) => (
            <SkeletonBlock key={item} className="h-3.5 w-2/3" />
          ))}
        </div>
        {rows.map((row) => (
          <div
            key={row}
            className={cn(
              tableRowSize,
              'grid grid-cols-7 content-center gap-x-4 gap-y-2 border-t px-3',
            )}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((item) => (
              <SkeletonBlock key={item} className="h-3.5 w-3/4" />
            ))}
          </div>
        ))}
      </Card>
      <div className="grid gap-3 md:hidden">
        {rows.map((row) => (
          <Card key={row} className={cn(cardRowSize, 'justify-center gap-2 rounded-2xl p-4')}>
            <div className="flex h-11 items-center gap-2.5">
              <SkeletonBlock className="size-9" />
              <SkeletonText widths={['w-24', 'w-32']} />
            </div>
            <div className="flex h-9 items-center">
              <SkeletonText widths={['w-32', 'w-12']} />
            </div>
            <div className="grid h-14 grid-cols-2 content-center border-y">
              <SkeletonText widths={['w-20', 'w-12']} />
              <SkeletonText widths={['w-16', 'w-12']} />
            </div>
            <div className="flex h-5 items-center">
              <SkeletonBlock className="h-3.5 w-2/5" />
            </div>
            <div className="flex h-10 items-center">
              <SkeletonBlock className="h-3.5 w-24" />
            </div>
          </Card>
        ))}
      </div>
      <SkeletonBlock className="h-11 w-52 self-start" />
    </section>
  );
}
