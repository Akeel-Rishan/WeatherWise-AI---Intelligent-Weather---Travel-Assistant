import { render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { buildHourlyChartRows } from '@/lib/chart-data';
import { colomboWeather, nullForecast } from '@/test/fixtures/weather/fixtures';

import { ChartPlots } from './chart-plots';

const calls = vi.hoisted(() => ({ area: vi.fn(), bar: vi.fn() }));

vi.mock('recharts', async (original) => {
  const charts = await original<typeof import('recharts')>();
  return {
    ...charts,
    ResponsiveContainer: ({ children }: ComponentProps<typeof charts.ResponsiveContainer>) => (
      <charts.ResponsiveContainer width={320} height={220}>
        {children}
      </charts.ResponsiveContainer>
    ),
    Area: (props: ComponentProps<typeof charts.Area>) => {
      calls.area(props);
      return <charts.Area {...props} />;
    },
    Bar: (props: ComponentProps<typeof charts.Bar>) => {
      calls.bar(props);
      return <charts.Bar {...props} />;
    },
  };
});

afterEach(() => vi.unstubAllGlobals());

it('renders both plots, keeps null values disconnected and honors reduced motion', () => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  const chart = {
    rows: buildHourlyChartRows(colomboWeather.hourly, {
      nowLocalIso: colomboWeather.current.observedAt,
    }),
    range: 'hourly' as const,
    units: colomboWeather.meta.units,
  };
  const view = render(<ChartPlots tab="temperature" {...chart} showProbability showAmount />);
  expect(view.container.querySelector('.recharts-surface')).toBeInTheDocument();
  expect(view.container.querySelector('.recharts-reference-area')).toBeInTheDocument();
  expect(calls.area).toHaveBeenCalledWith(
    expect.objectContaining({ isAnimationActive: false, connectNulls: false }),
  );
  view.rerender(<ChartPlots tab="rain" {...chart} showProbability showAmount />);
  expect(view.container.querySelector('.recharts-surface')).toBeInTheDocument();
  expect(calls.bar).toHaveBeenCalledWith(expect.objectContaining({ isAnimationActive: false }));
  view.rerender(
    <ChartPlots
      tab="rain"
      {...chart}
      rows={buildHourlyChartRows(nullForecast.hourly)}
      showProbability={false}
      showAmount
    />,
  );
  expect(view.container.querySelector('.recharts-surface')).toBeInTheDocument();
});
