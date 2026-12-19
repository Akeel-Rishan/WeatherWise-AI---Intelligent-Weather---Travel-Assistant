'use client';

import dynamic from 'next/dynamic';
import { Tabs } from 'radix-ui';
import { memo, useMemo, useState } from 'react';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { DailyChartRow, HourlyChartRow } from '@/lib/chart-data';
import { cn } from '@/lib/utils';
import type { WeatherUnits } from '@/types/weather';

import { ChartDataTable } from './chart-data-table';
import { ChartLegend } from './chart-legend';
import {
  getChartReading,
  type ChartData,
  type ForecastRange,
  type ForecastTab,
} from './chart-presentation';
import { ChartSkeleton } from './chart-skeleton';
import { chartControlsClass, chartHeightClass, ForecastPanel } from './forecast-layout';

const Plots = dynamic(() => import('./chart-plots').then((module) => module.ChartPlots), {
  ssr: false,
  loading: () => <ChartSkeleton />,
});
const controlClass =
  'min-h-10 rounded-lg px-2.5 text-xs font-semibold text-content-muted hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs';

export const ForecastCharts = memo(function ForecastCharts({
  hourly,
  daily,
  units,
  range,
  hourlyPeriod,
  hourlyLoading,
  hourlyError,
  hourlyStale,
  dailyStale,
  hourlyPending = false,
  dailyPending = false,
  onRangeChange,
}: {
  hourly: HourlyChartRow[];
  daily: DailyChartRow[];
  units: WeatherUnits;
  range: ForecastRange;
  hourlyPeriod: string;
  hourlyLoading: boolean;
  hourlyError: boolean;
  hourlyStale: boolean;
  dailyStale: boolean;
  hourlyPending?: boolean;
  dailyPending?: boolean;
  onRangeChange: (range: ForecastRange) => void;
}) {
  const [tab, setTab] = useState<ForecastTab>('temperature');
  const isHourly = range === 'hourly';
  const rows = isHourly ? hourly : daily;
  const period = isHourly ? hourlyPeriod : 'the next 5 days';
  const loading = isHourly && hourlyLoading;
  const failed = isHourly && hourlyError;
  const updating = isHourly ? hourlyPending : dailyPending;
  const stale = isHourly ? hourlyStale : dailyStale;
  const data: ChartData = { range, rows, units };
  const reading = useMemo(
    () => getChartReading(tab, { range, rows, units }, period, stale),
    [tab, range, rows, units, period, stale],
  );
  const available =
    tab === 'temperature' ? reading.showTemperature : reading.showProbability || reading.showAmount;
  const noProbability =
    tab === 'rain' && !reading.showProbability && !loading && !failed && rows.length > 0;

  function chartPanel() {
    return (
      <>
        <div className={cn('mt-3', updating && 'opacity-65 motion-safe:transition-opacity')}>
          {loading ? (
            <ChartSkeleton />
          ) : failed ? (
            <div
              className={`${chartHeightClass} grid place-items-center px-3 text-center text-sm text-content-muted`}
            >
              Hourly chart data is unavailable.
            </div>
          ) : available ? (
            <div role="img" aria-label={reading.description} className={chartHeightClass}>
              <div aria-hidden="true" className="size-full">
                <Plots
                  {...data}
                  tab={tab}
                  showAmount={reading.showAmount}
                  showProbability={reading.showProbability}
                />
              </div>
            </div>
          ) : (
            <div
              role="img"
              aria-label={reading.description}
              className={`${chartHeightClass} grid place-items-center px-3 text-center text-sm text-content-muted`}
            >
              {noProbability
                ? 'Rain probability isn’t available for this period.'
                : 'No readings are available for this period.'}
            </div>
          )}
        </div>
        <ChartLegend
          tab={tab}
          range={range}
          amount={reading.showAmount}
          probability={reading.showProbability}
          precipitationUnit={units.precipitation}
        />
        <div className="grid min-h-10 content-center gap-1 text-xs leading-4 text-content-muted">
          {noProbability && available && <p>Rain probability isn’t available for this period.</p>}
          {!loading && !failed && <p>{reading.caption}</p>}
        </div>
        {!loading && !failed && rows.length > 0 ? (
          <ChartDataTable rows={rows} range={range} units={units} period={period} />
        ) : (
          <div className="min-h-10" />
        )}
      </>
    );
  }

  return (
    <ForecastPanel aria-busy={loading || updating}>
      <Tabs.Root
        value={tab}
        onValueChange={(value) => {
          if (value === 'temperature' || value === 'rain') setTab(value);
        }}
      >
        <div className={chartControlsClass}>
          <Tabs.List
            aria-label="Forecast charts"
            className="inline-flex max-w-full shrink-0 items-center gap-0.5 rounded-xl border bg-muted p-px"
          >
            <Tabs.Trigger value="temperature" className={controlClass}>
              Temperature
            </Tabs.Trigger>
            <Tabs.Trigger value="rain" className={controlClass}>
              Rain
            </Tabs.Trigger>
          </Tabs.List>
          <ToggleGroup
            type="single"
            spacing={1}
            value={range}
            aria-label="Chart range"
            onValueChange={(value) => {
              if (value === 'hourly' || value === 'daily') onRangeChange(value);
            }}
            className="max-w-full gap-0.5 rounded-xl border bg-muted p-px"
          >
            <ToggleGroupItem value="hourly" className={controlClass}>
              Hourly
            </ToggleGroupItem>
            <ToggleGroupItem value="daily" className={controlClass}>
              5-day
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <Tabs.Content value="temperature" className="min-w-0 rounded-md">
          {tab === 'temperature' && chartPanel()}
        </Tabs.Content>
        <Tabs.Content value="rain" className="min-w-0 rounded-md">
          {tab === 'rain' && chartPanel()}
        </Tabs.Content>
      </Tabs.Root>
    </ForecastPanel>
  );
});
