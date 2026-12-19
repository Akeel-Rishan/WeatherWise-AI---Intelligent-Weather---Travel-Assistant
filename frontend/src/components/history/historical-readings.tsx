import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { HistoricalWeatherResult } from '@/types/historical';

import { DataQualityNotices } from './data-quality-notices';
import { HistoricalCharts } from './historical-charts';
import { HistoricalDataTable } from './historical-data-table';
import { summarySize } from './history-layout';
import { StatsCards } from './stats-cards';

export function HistoricalReadings({ result }: { result: HistoricalWeatherResult }) {
  return (
    <>
      {result.summary && (
        <Card
          className={cn(summarySize, 'justify-center gap-1.5 rounded-2xl bg-accent/45 p-4 sm:p-5')}
        >
          <h3 className="text-sm font-semibold">Weather summary</h3>
          <p className="text-sm leading-relaxed text-content-muted">{result.summary}</p>
          {/* The AI summary can be added here when that feature is available. */}
        </Card>
      )}
      <DataQualityNotices result={result} />
      <StatsCards stats={result.stats} units={result.units} />
      <SectionErrorBoundary label="historical charts" resetKey={result.meta.fetchedAt}>
        <HistoricalCharts result={result} />
      </SectionErrorBoundary>
      <Card className="min-w-0 gap-3 rounded-2xl p-4 sm:p-5">
        <h3 className="font-semibold">Daily records</h3>
        <HistoricalDataTable daily={result.daily} units={result.units} />
      </Card>
    </>
  );
}
