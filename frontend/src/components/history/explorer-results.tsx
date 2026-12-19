import type { Ref } from 'react';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { LastUpdated } from '@/components/weather/last-updated';
import { cn } from '@/lib/utils';
import type { HistoricalWeatherResult } from '@/types/historical';
import type { Location } from '@/types/location';

import { DataQualityNotices } from './data-quality-notices';
import { ExplorerEmptyState } from './explorer-empty-state';
import { HistoricalCharts } from './historical-charts';
import { HistoricalDataTable } from './historical-data-table';
import { resultsStack, summarySize } from './history-layout';
import { ResultsHeader } from './results-header';
import { SaveRecordButton } from './save-record-button';
import { StatsCards } from './stats-cards';

export function ExplorerResults({
  result,
  location,
  headingRef,
  updating = false,
  saveDisabled = false,
  hideStaleBadge = false,
}: {
  result: HistoricalWeatherResult;
  location: Location;
  headingRef?: Ref<HTMLHeadingElement>;
  updating?: boolean;
  saveDisabled?: boolean;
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
          <SaveRecordButton
            key={`${dateKey}:${result.unit}`}
            result={result}
            location={location}
            disabled={saveDisabled || updating}
          />
        }
      />
      <Card
        className={cn(summarySize, 'justify-center gap-1.5 rounded-2xl bg-accent/45 p-4 sm:p-5')}
      >
        <h3 className="text-sm font-semibold">Weather summary</h3>
        <p className="text-sm leading-relaxed text-content-muted">{result.summary}</p>
        {/* The AI summary can be added here when that feature is available. */}
      </Card>
      <DataQualityNotices result={result} />
      <StatsCards stats={result.stats} units={result.units} />
      <HistoricalCharts key={dateKey} result={result} />
      <Card className="min-w-0 gap-3 rounded-2xl p-4 sm:p-5">
        <h3 className="font-semibold">Daily records</h3>
        <HistoricalDataTable key={dateKey} daily={result.daily} units={result.units} />
      </Card>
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
