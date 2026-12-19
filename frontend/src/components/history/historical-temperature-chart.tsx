'use client';

import { useId } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import {
  axisText,
  gridStroke,
  primaryStroke,
  tooltipBounds,
} from '@/components/forecast/chart-axes';
import { getTemperatureDomain } from '@/lib/chart-data';
import { formatTemp } from '@/lib/format-weather';
import type { HistoricalChartRow } from '@/lib/historical/chart-rows';

import {
  HistoricalChartPlot,
  HistoricalChartTooltip,
  type HistoricalPlotProps,
  type PlotData,
} from './historical-chart-plot';

function modelRanges(rows: readonly HistoricalChartRow[]) {
  const ranges: { start: string; end: string }[] = [];
  let previous: { start: string; end: string } | undefined;
  for (const { date, provisional } of rows) {
    if (!provisional) previous = undefined;
    else if (previous) previous.end = date;
    else {
      previous = { start: date, end: date };
      ranges.push(previous);
    }
  }
  return ranges;
}

function TemperaturePlot({ rows, units, ticks, tickFormatter }: PlotData) {
  const fill = useId();
  return (
    <ComposedChart
      data={rows}
      margin={{ top: 12, right: 12, bottom: 2, left: 0 }}
      accessibilityLayer={false}
    >
      <defs>
        <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={primaryStroke} stopOpacity={0.3} />
          <stop offset="100%" stopColor={primaryStroke} stopOpacity={0.08} />
        </linearGradient>
      </defs>
      <CartesianGrid vertical={false} stroke={gridStroke} strokeOpacity={0.65} />
      <XAxis
        dataKey="date"
        ticks={ticks}
        tickFormatter={tickFormatter}
        minTickGap={14}
        tick={axisText}
        tickLine={false}
        axisLine={false}
        height={32}
      />
      <YAxis
        domain={getTemperatureDomain(rows, ['tempMin', 'tempMax', 'tempMean'])}
        width={48}
        tick={axisText}
        tickLine={false}
        axisLine={false}
        tickFormatter={(value: number) =>
          formatTemp(value, {
            unitSymbol: units.temperature,
            withUnit: true,
            precision: Number.isInteger(value) ? 0 : 1,
          })
        }
      />
      {modelRanges(rows).map(({ start, end }) =>
        start === end ? (
          <ReferenceLine
            key={start}
            x={start}
            stroke={primaryStroke}
            strokeOpacity={0.65}
            strokeDasharray="4 3"
          />
        ) : (
          <ReferenceArea
            key={start}
            x1={start}
            x2={end}
            fill={primaryStroke}
            fillOpacity={0.1}
            stroke={primaryStroke}
            strokeOpacity={0.35}
            strokeDasharray="4 3"
          />
        ),
      )}
      <Tooltip
        allowEscapeViewBox={tooltipBounds}
        isAnimationActive={false}
        filterNull={false}
        content={({ active, label }) => (
          <HistoricalChartTooltip
            units={units}
            row={active ? rows.find((row) => row.date === label) : undefined}
          />
        )}
      />
      <Area
        type="monotone"
        dataKey="band"
        fill={`url(#${fill})`}
        stroke={primaryStroke}
        strokeOpacity={0.35}
        dot={false}
        connectNulls={false}
        isAnimationActive={false}
      />
      <Line
        type="monotone"
        dataKey="tempMean"
        stroke={primaryStroke}
        strokeWidth={2.25}
        dot={rows.length <= 31 ? { r: 2, fill: primaryStroke } : false}
        connectNulls={false}
        isAnimationActive={false}
      />
    </ComposedChart>
  );
}

export function HistoricalTemperatureChart(props: HistoricalPlotProps) {
  return (
    <HistoricalChartPlot {...props}>{(plot) => <TemperaturePlot {...plot} />}</HistoricalChartPlot>
  );
}
