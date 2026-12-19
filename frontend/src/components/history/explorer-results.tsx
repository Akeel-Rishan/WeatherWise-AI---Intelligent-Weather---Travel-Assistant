import type { Ref } from 'react';

import { ExportMenu } from '@/components/export/export-menu';
import { Badge } from '@/components/ui/badge';
import { LastUpdated } from '@/components/weather/last-updated';
import { exportExplorerUrl } from '@/lib/api/export';
import { cn } from '@/lib/utils';
import type { HistoricalWeatherResult } from '@/types/historical';
import type { Location } from '@/types/location';

import { ExplorerEmptyState } from './explorer-empty-state';
import { HistoricalReadings } from './historical-readings';
import { resultsStack } from './history-layout';
import { ResultsHeader } from './results-header';
import { SaveRecordButton } from './save-record-button';

export function ExplorerResults({
  result,
  location,
  headingRef,
  updating = false,
  saveDisabled = false,
  exportDisabled = false,
  hideStaleBadge = false,
}: {
  result: HistoricalWeatherResult;
  location: Location;
  headingRef?: Ref<HTMLHeadingElement>;
  updating?: boolean;
  saveDisabled?: boolean;
  exportDisabled?: boolean;
  hideStaleBadge?: boolean;
}) {
  if (result.stats.coverage.daysWithData === 0) {
    return (
      <ExplorerEmptyState
        empty
        headingRef={headingRef}
        recent={result.meta.sources.some((source) => source.includes('recent days'))}
      />
    );
  }
  const dateKey = `${result.range.startDate}:${result.range.endDate}:${location.latitude}:${location.longitude}`;
  return (
    <section
      aria-label="Weather history results"
      aria-busy={updating}
      className={cn(resultsStack, updating && 'opacity-70 motion-safe:transition-opacity')}
    >
      <ResultsHeader
        result={result}
        location={location}
        headingRef={headingRef}
        actions={
          <>
            <SaveRecordButton
              key={`${dateKey}:${result.unit}`}
              result={result}
              location={location}
              disabled={saveDisabled || updating}
            />
            <ExportMenu
              urlFor={(options) =>
                exportExplorerUrl({ ...result.range, location, unit: result.unit, ...options })
              }
              disabledReason={exportDisabled ? 'Waiting for updated data' : undefined}
            />
          </>
        }
      />
      <HistoricalReadings key={dateKey} result={result} />
      <footer className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-t pt-2 text-xs text-content-muted">
        <a
          href="https://open-meteo.com/"
          className="inline-flex min-h-10 items-center text-brand-text underline underline-offset-2"
          target="_blank"
          rel="noreferrer"
        >
          {result.meta.attribution}
        </a>
        <LastUpdated
          meta={{ ...result.meta, source: result.meta.sources.join(' · ') }}
          label="Fetched"
          hideSavedBadge={hideStaleBadge}
        />
        {result.meta.cached && !result.meta.stale && <Badge variant="secondary">Cached</Badge>}
      </footer>
    </section>
  );
}
