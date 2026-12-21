'use client';

import { ResponsiveContainer } from 'recharts';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { shouldAnimate } from '@/lib/motion';

import type { ChartData, ForecastTab } from './chart-presentation';
import { RainChart } from './rain-chart';
import { TemperatureChart } from './temperature-chart';

export function ChartPlots({
  tab,
  showAmount,
  showProbability,
  ...data
}: ChartData & {
  tab: ForecastTab;
  showAmount: boolean;
  showProbability: boolean;
}) {
  const animate = shouldAnimate(usePrefersReducedMotion());
  return (
    <div data-chart-motion={animate} className="h-full min-w-0">
      <ResponsiveContainer
        width="100%"
        height="100%"
        minWidth={0}
        initialDimension={{ width: 300, height: 220 }}
      >
        {tab === 'temperature' ? (
          <TemperatureChart {...data} animate={animate} />
        ) : (
          <RainChart
            {...data}
            showAmount={showAmount}
            showProbability={showProbability}
            animate={animate}
          />
        )}
      </ResponsiveContainer>
    </div>
  );
}
