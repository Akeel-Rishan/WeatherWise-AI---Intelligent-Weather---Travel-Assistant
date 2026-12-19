'use client';

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Rectangle,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts';

import {
  axisText,
  gridStroke,
  rainFill,
  secondaryStroke,
  tooltipBounds,
} from '@/components/forecast/chart-axes';
import { formatWeatherNumber } from '@/lib/format-weather';

import {
  HistoricalChartPlot,
  HistoricalChartTooltip,
  type HistoricalPlotProps,
  type PlotData,
} from './historical-chart-plot';

function RainBar({ x, y, width, height, value, payload }: BarShapeProps) {
  if (typeof value !== 'number') return null;
  const preliminary = Boolean(payload?.provisional);
  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      radius={[2, 2, 0, 0]}
      fill={rainFill}
      fillOpacity={preliminary ? 0.42 : 0.82}
      stroke={preliminary ? rainFill : undefined}
      strokeDasharray={preliminary ? '2 2' : undefined}
    />
  );
}

function RainPlot({ rows, units, average, ticks, tickFormatter }: PlotData) {
  return (
    <ComposedChart
      data={rows}
      margin={{ top: 12, right: 12, bottom: 2, left: 0 }}
      accessibilityLayer={false}
    >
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
        width={48}
        tick={axisText}
        tickLine={false}
        axisLine={false}
        domain={[0, rows.some((row) => (row.precipitationSum ?? 0) > 0) ? 'auto' : 1]}
        tickFormatter={(value: number) =>
          `${formatWeatherNumber(value, 'auto')}\u00a0${units.precipitation}`
        }
      />
      <Bar dataKey="precipitationSum" shape={RainBar} isAnimationActive={false} />
      {average !== null && (
        <ReferenceLine
          y={average}
          stroke={secondaryStroke}
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      )}
      <Tooltip
        allowEscapeViewBox={tooltipBounds}
        isAnimationActive={false}
        filterNull={false}
        content={({ active, label }) => (
          <HistoricalChartTooltip
            rain
            units={units}
            row={active ? rows.find((row) => row.date === label) : undefined}
          />
        )}
      />
    </ComposedChart>
  );
}

export function HistoricalRainChart(props: HistoricalPlotProps) {
  return <HistoricalChartPlot {...props}>{(plot) => <RainPlot {...plot} />}</HistoricalChartPlot>;
}
