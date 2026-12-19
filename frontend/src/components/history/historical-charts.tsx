'use client';

import dynamic from 'next/dynamic';
import { memo, useMemo } from 'react';

import { ChartTableDisclosure } from '@/components/forecast/chart-data-table';
import { ChartSkeleton } from '@/components/forecast/chart-skeleton';
import { chartHeightClass } from '@/components/forecast/forecast-layout';
import { Card } from '@/components/ui/card';
import { buildHistoricalChartRows, summarizeHistorical } from '@/lib/historical/chart-rows';
import type { HistoricalWeatherResult } from '@/types/historical';

import { HistoricalDataTable } from './historical-data-table';
import { chartPanelSize, chartTitleSize, chartsGridSize } from './history-layout';

const Temperature = dynamic(
  () =>
    import('./historical-temperature-chart').then((module) => module.HistoricalTemperatureChart),
  {
    ssr: false,
    loading: ChartSkeleton,
  },
);
const Rain = dynamic(
  () => import('./historical-rain-chart').then((module) => module.HistoricalRainChart),
  {
    ssr: false,
    loading: ChartSkeleton,
  },
);

const chartTypes = [
  { type: 'temperature', label: 'Temperature trend', Plot: Temperature },
  { type: 'rain', label: 'Rainfall', Plot: Rain },
] as const;

export const HistoricalCharts = memo(function HistoricalCharts({
  result,
}: {
  result: HistoricalWeatherResult;
}) {
  const rows = useMemo(() => buildHistoricalChartRows(result.daily), [result.daily]);
  const captions = summarizeHistorical(result);
  const preliminary = rows.some((row) => row.provisional);
  const average = result.stats.precipitation.averagePerDay;
  return (
    <section aria-label="Historical charts" className={chartsGridSize}>
      {chartTypes.map(({ type, label, Plot }) => {
        const legend =
          type === 'temperature'
            ? [
                { label: 'Daily mean', className: 'h-0 border-t-2 border-brand-text' },
                { label: 'Low–high range', className: 'h-2 rounded-sm bg-brand-text/25' },
              ]
            : [
                { label: 'Daily rainfall', className: 'h-2 rounded-sm bg-weather-rain' },
                ...(average === null
                  ? []
                  : [
                      {
                        label: 'Daily average',
                        className: 'h-0 border-t-2 border-dashed border-weather-snow',
                      },
                    ]),
              ];
        if (preliminary)
          legend.push({
            label: 'Preliminary',
            className: 'h-2 rounded-sm border border-dashed border-brand-text bg-accent',
          });
        return (
          <Card key={type} className={chartPanelSize}>
            <h3 className={`${chartTitleSize} font-semibold`}>{label}</h3>
            <div
              className={chartHeightClass}
              role="img"
              aria-label={`${label} for ${result.range.days} days. ${captions[type]}`}
            >
              <div aria-hidden="true" className="size-full">
                <Plot rows={rows} units={result.units} average={average} />
              </div>
            </div>
            <div className="grid min-h-16 content-center gap-1 text-xs text-content-muted">
              <ul
                aria-label={`${label} legend`}
                className="flex flex-wrap items-center gap-x-3 gap-y-1"
              >
                {legend.map((item) => (
                  <li key={item.label} className="flex items-center gap-1.5">
                    <span aria-hidden className={`w-4 ${item.className}`} />
                    {item.label}
                  </li>
                ))}
              </ul>
              <p>{captions[type]}</p>
            </div>
            <ChartTableDisclosure>
              <HistoricalDataTable daily={result.daily} units={result.units} compact />
            </ChartTableDisclosure>
          </Card>
        );
      })}
    </section>
  );
});
