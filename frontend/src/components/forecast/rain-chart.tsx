'use client';

import { motion } from '@/lib/motion';

import {
  Bar,
  type BarShapeProps,
  CartesianGrid,
  ComposedChart,
  Line,
  Rectangle,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { getRainReading } from '@/lib/chart-data';

import {
  axisText,
  gridStroke,
  makeChartTicks,
  rainFill,
  secondaryStroke,
  tooltipBounds,
} from './chart-axes';
import type { ChartData } from './chart-presentation';
import { ChartTooltip } from './chart-tooltip';

function ProbabilityBar({ x, y, width, height, value }: BarShapeProps) {
  if (typeof value !== 'number') return null;
  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      radius={[3, 3, 0, 0]}
      fill={rainFill}
      fillOpacity={Math.min(1, Math.max(0.32, 0.32 + value * 0.0068))}
    />
  );
}

export function RainChart({
  rows,
  range,
  units,
  animate,
  showAmount,
  showProbability,
}: ChartData & {
  animate: boolean;
  showAmount: boolean;
  showProbability: boolean;
}) {
  const hourly = range === 'hourly';
  const ticks = makeChartTicks(rows, hourly);
  return (
    <ComposedChart
      data={rows}
      margin={{ top: 12, right: 10, bottom: 0, left: 0 }}
      accessibilityLayer={false}
      barCategoryGap={hourly ? '18%' : '40%'}
    >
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
        yAxisId="chance"
        domain={[0, 100]}
        ticks={[0, 25, 50, 75, 100]}
        hide={!showProbability}
        tick={axisText}
        tickLine={false}
        axisLine={false}
        width={43}
        tickFormatter={(value: number) => `${value}%`}
      />
      {showAmount && (
        <YAxis
          yAxisId="amount"
          orientation={showProbability ? 'right' : 'left'}
          domain={[0, 'auto']}
          tick={axisText}
          tickLine={false}
          axisLine={false}
          width={47}
          tickCount={4}
          tickFormatter={(value: number) => `${value} ${units.precipitation}`}
        />
      )}
      {showProbability && (
        <ReferenceLine
          yAxisId="chance"
          y={50}
          stroke="var(--content-muted)"
          strokeOpacity={0.65}
          strokeDasharray="4 4"
          label={{
            value: '50%',
            position: 'insideTopLeft',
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
            tab="rain"
            units={units}
            row={active ? rows.find((row) => getRainReading(row).key === label) : undefined}
          />
        )}
      />
      {showProbability && (
        <Bar
          yAxisId="chance"
          dataKey={hourly ? 'precipitationProbability' : 'precipitationProbabilityMax'}
          shape={ProbabilityBar}
          maxBarSize={50}
          isAnimationActive={animate}
          animationDuration={motion.slow}
        />
      )}
      {showAmount && (
        <Line
          yAxisId="amount"
          dataKey={hourly ? 'precipitation' : 'precipitationSum'}
          type="monotone"
          stroke={secondaryStroke}
          strokeWidth={2}
          strokeDasharray="4 3"
          dot={hourly ? false : { r: 2.5 }}
          connectNulls={false}
          isAnimationActive={animate}
          animationDuration={motion.slow}
        />
      )}
    </ComposedChart>
  );
}
