'use client';

import { motion } from '@/lib/motion';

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
  getRainReading,
  getTemperatureDomain,
  type HourlyChartRow,
  type TemperatureKey,
} from '@/lib/chart-data';
import { formatTemp } from '@/lib/format-weather';

import {
  axisText,
  gridStroke,
  makeChartTicks,
  primaryStroke,
  secondaryStroke,
  tooltipBounds,
} from './chart-axes';
import type { ChartData } from './chart-presentation';
import { ChartTooltip } from './chart-tooltip';

function nightBands(rows: HourlyChartRow[]) {
  const bands: { from: string; to: string }[] = [];
  let from: string | undefined;
  rows.forEach((row, index) => {
    if (row.isDay === false) from ??= row.time;
    if (from && (row.isDay !== false || index === rows.length - 1)) {
      bands.push({ from, to: row.time });
      from = undefined;
    }
  });
  return bands;
}

export function TemperatureChart({
  rows,
  range,
  units,
  animate,
}: ChartData & { animate: boolean }) {
  const gradientId = useId();
  const hourly = range === 'hourly';
  const hourlyRows = rows.filter((row): row is HourlyChartRow => 'time' in row);
  const now = hourlyRows.find((row) => row.isNow)?.time;
  const keys: TemperatureKey[] = hourly ? ['temperature', 'feelsLike'] : ['tempMax', 'tempMin'];
  const domain = getTemperatureDomain(rows, keys);
  const ticks = makeChartTicks(rows, hourly);
  return (
    <ComposedChart
      data={rows}
      margin={{ top: 15, right: 12, bottom: 0, left: 0 }}
      accessibilityLayer={false}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={primaryStroke} stopOpacity={0.22} />
          <stop offset="100%" stopColor={primaryStroke} stopOpacity={0.025} />
        </linearGradient>
      </defs>
      <CartesianGrid vertical={false} stroke={gridStroke} strokeOpacity={0.65} />
      <XAxis
        dataKey={hourly ? 'time' : 'date'}
        {...ticks}
        tick={axisText}
        tickLine={false}
        axisLine={false}
        minTickGap={13}
        interval="preserveStartEnd"
        tickMargin={7}
        height={30}
      />
      <YAxis
        tick={axisText}
        tickLine={false}
        axisLine={false}
        width={46}
        domain={domain}
        tickCount={5}
        tickFormatter={(value: number) =>
          formatTemp(value, {
            withUnit: true,
            unitSymbol: units.temperature,
            precision: Number.isInteger(value) ? 0 : 1,
          })
        }
      />
      {hourly &&
        nightBands(hourlyRows).map(({ from, to }) => (
          <ReferenceArea
            key={from}
            x1={from}
            x2={to}
            fill="var(--weather-cloud)"
            fillOpacity={0.1}
            stroke="none"
          />
        ))}
      {now && (
        <ReferenceLine
          x={now}
          stroke={primaryStroke}
          strokeWidth={1.25}
          strokeDasharray="4 3"
          label={{
            value: 'Now',
            position: 'insideTopRight',
            fill: 'var(--content-muted)',
            fontSize: 10,
          }}
        />
      )}
      <Tooltip
        allowEscapeViewBox={tooltipBounds}
        filterNull={false}
        isAnimationActive={false}
        content={({ active, label }) => (
          <ChartTooltip
            tab="temperature"
            units={units}
            row={active ? rows.find((row) => getRainReading(row).key === label) : undefined}
          />
        )}
      />
      {hourly ? (
        <Area
          type="monotone"
          dataKey="temperature"
          stroke={primaryStroke}
          strokeWidth={2.25}
          dot={false}
          fill={`url(#${gradientId})`}
          connectNulls={false}
          isAnimationActive={animate}
          animationDuration={motion.slow}
        />
      ) : (
        <Line
          type="monotone"
          dataKey="tempMax"
          stroke={primaryStroke}
          strokeWidth={2.25}
          dot={{ r: 3 }}
          connectNulls={false}
          isAnimationActive={animate}
          animationDuration={motion.slow}
        />
      )}
      <Line
        type="monotone"
        dataKey={hourly ? 'feelsLike' : 'tempMin'}
        stroke={secondaryStroke}
        strokeWidth={1.75}
        strokeDasharray="5 4"
        dot={hourly ? false : { r: 3 }}
        connectNulls={false}
        isAnimationActive={animate}
        animationDuration={motion.slow}
      />
    </ComposedChart>
  );
}
