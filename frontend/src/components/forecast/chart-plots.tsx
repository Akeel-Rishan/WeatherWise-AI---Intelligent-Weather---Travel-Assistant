'use client';

import { ResponsiveContainer } from 'recharts';
import { useSyncExternalStore } from 'react';

import type { ChartData, ForecastTab } from './chart-presentation';
import { RainChart } from './rain-chart';
import { TemperatureChart } from './temperature-chart';

const reducedMotion = '(prefers-reduced-motion: reduce)';

function subscribe(listener: () => void) {
  const media = window.matchMedia?.(reducedMotion);
  media?.addEventListener('change', listener);
  return () => media?.removeEventListener('change', listener);
}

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
  const reduce = useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(reducedMotion).matches ?? true,
    () => true,
  );
  return (
    <ResponsiveContainer
      width="100%"
      height="100%"
      minWidth={0}
      initialDimension={{ width: 300, height: 220 }}
    >
      {tab === 'temperature' ? (
        <TemperatureChart {...data} animate={!reduce} />
      ) : (
        <RainChart
          {...data}
          showAmount={showAmount}
          showProbability={showProbability}
          animate={!reduce}
        />
      )}
    </ResponsiveContainer>
  );
}
