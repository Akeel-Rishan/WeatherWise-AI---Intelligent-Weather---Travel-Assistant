import { MapPin } from 'lucide-react';
import { type ReactNode, type Ref } from 'react';

import { Card } from '@/components/ui/card';
import { getCountryFlagEmoji, secondaryLabel } from '@/lib/format-location';
import { formatDateRange } from '@/lib/historical/date-range';
import { formatUtcOffset } from '@/lib/local-time';
import { cn } from '@/lib/utils';
import type { HistoricalWeatherResult } from '@/types/historical';
import type { Location } from '@/types/location';

import { resultsHeaderSize } from './history-layout';

export function ResultsHeader({
  result,
  location,
  headingRef,
  actions,
}: {
  result: HistoricalWeatherResult;
  location: Location;
  headingRef?: Ref<HTMLHeadingElement>;
  actions: ReactNode;
}) {
  const secondary = secondaryLabel(location);
  const flag = getCountryFlagEmoji(location.countryCode);
  const { timezone, utcOffsetSeconds, elevation } = result.location;
  return (
    <Card
      className={cn(
        resultsHeaderSize,
        'justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5',
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl border bg-accent text-brand-text"
        >
          {flag ?? <MapPin className="size-5" />}
        </span>
        <div className="min-w-0">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-xl font-semibold wrap-break-word sm:text-2xl"
          >
            {location.name}
          </h2>
          {secondary && <p className="text-sm wrap-break-word text-content-muted">{secondary}</p>}
          <p className="mt-1 text-sm font-medium tabular-nums">{formatDateRange(result.range)}</p>
          <p className="mt-1 text-xs text-content-muted">
            {timezone} ({formatUtcOffset(utcOffsetSeconds)})
            {elevation !== null && ` · ${elevation} m elevation`}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        {actions}
        {/* Phase 3.4: place the Export action beside Save. */}
      </div>
    </Card>
  );
}
