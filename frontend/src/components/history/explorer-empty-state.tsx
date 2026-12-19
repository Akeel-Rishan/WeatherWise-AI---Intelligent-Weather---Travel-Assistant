import type { Ref } from 'react';

import { Card } from '@/components/ui/card';

export function ExplorerEmptyState({
  empty = false,
  recent = false,
  headingRef,
}: {
  empty?: boolean;
  recent?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <Card className="min-h-36 justify-center gap-1.5 rounded-2xl p-5 sm:p-6">
      <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="text-lg font-semibold">
        {empty ? 'No weather data is available for this period' : 'Explore past weather'}
      </h2>
      <p className="text-sm text-content-muted">
        {empty
          ? recent
            ? 'Try an earlier range while the newest readings become available.'
            : 'Try a different date range or location.'
          : 'Pick a place and a date range to see temperatures, rainfall and trends.'}
      </p>
    </Card>
  );
}
