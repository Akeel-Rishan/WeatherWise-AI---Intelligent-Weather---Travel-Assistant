import { ExplorerSkeleton } from '@/components/history/explorer-skeleton';
import { Card } from '@/components/ui/card';
import { SkeletonBlock, SkeletonText } from '@/components/ui/skeleton';

import { savedStack } from './saved-layout';

export function RecordDetailSkeleton({
  withHeader = true,
  rows = 15,
}: {
  withHeader?: boolean;
  rows?: number;
}) {
  return (
    <section aria-label="Loading saved record" aria-busy="true" className={savedStack}>
      {withHeader && (
        <Card className="min-h-40 justify-center rounded-2xl p-4 sm:p-5">
          <SkeletonText widths={['w-36', 'w-52', 'w-32']} />
        </Card>
      )}
      <Card className="min-h-56 justify-center rounded-2xl p-4 sm:p-5">
        <SkeletonBlock className="h-4 w-28" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((entry) => (
            <SkeletonText key={entry} widths={['w-24', 'w-32']} />
          ))}
        </div>
      </Card>
      <Card className="min-h-28 justify-center rounded-2xl p-4 sm:p-5">
        <SkeletonText widths={['w-24', 'w-2/3']} />
      </Card>
      <ExplorerSkeleton rows={rows} withHeader={false} />
    </section>
  );
}
