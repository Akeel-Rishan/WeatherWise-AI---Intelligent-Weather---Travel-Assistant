'use client';

import { useState, type ReactElement } from 'react';
import { ResponsiveContainer } from 'recharts';

import { formatShortDate } from '@/lib/local-time';
import { formatPrecipitation, formatTemp, formatWeatherNumber } from '@/lib/format-weather';
import { getXAxisTicks, type HistoricalChartRow } from '@/lib/historical/chart-rows';
import type { HistoricalUnits } from '@/types/historical';

export type HistoricalPlotProps = {
  rows: HistoricalChartRow[];
  units: HistoricalUnits;
  average: number | null;
};
export type PlotData = HistoricalPlotProps & {
  ticks: string[];
  tickFormatter: (date: string) => string;
};

export function HistoricalChartPlot({
  children,
  ...props
}: HistoricalPlotProps & {
  children: (props: PlotData) => ReactElement;
}) {
  const [width, setWidth] = useState(320);
  return (
    <ResponsiveContainer
      width="100%"
      height="100%"
      minWidth={0}
      initialDimension={{ width: 320, height: 220 }}
      onResize={setWidth}
    >
      {children({
        ...props,
        ticks: getXAxisTicks(props.rows, width),
        tickFormatter: formatShortDate,
      })}
    </ResponsiveContainer>
  );
}

export function HistoricalChartTooltip({
  row,
  units,
  rain = false,
}: {
  row?: HistoricalChartRow;
  units: HistoricalUnits;
  rain?: boolean;
}) {
  if (!row) return null;
  const temperature = (value: number | null) =>
    formatTemp(value, { unitSymbol: units.temperature, withUnit: true, precision: 1 });
  const amount = formatPrecipitation(row.precipitationSum, units.precipitation);
  const entries = rain
    ? [
        ['Rainfall', amount],
        ['Precipitation hours', formatWeatherNumber(row.rainHours, 'auto')],
      ]
    : [
        ['High', temperature(row.tempMax)],
        ['Low', temperature(row.tempMin)],
        ['Mean', temperature(row.tempMean)],
        ['Rainfall', amount],
      ];
  return (
    <div className="min-w-28 max-w-48 rounded-xl border bg-popover p-2.5 text-xs text-popover-foreground shadow-md">
      <p className="font-semibold">
        {row.weekday} {row.label}
      </p>
      {!rain && <p className="mt-0.5 text-content-muted">{row.condition}</p>}
      {row.provisional && <p className="mt-0.5 text-brand-text">Preliminary</p>}
      <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-2 gap-y-0.5 tabular-nums">
        {entries.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-content-muted">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
