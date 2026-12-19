import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { ChartDataTable } from '@/components/forecast/chart-data-table';
import { ForecastCharts } from '@/components/forecast/forecast-charts';
import { ChartSkeleton } from '@/components/forecast/chart-skeleton';
import { ChartTooltip } from '@/components/forecast/chart-tooltip';
import { DailyForecastCard } from '@/components/forecast/daily-forecast-card';
import { DailyCardsSkeleton } from '@/components/forecast/daily-forecast-cards';
import { chartHeightClass, dailyCardClass } from '@/components/forecast/forecast-layout';
import { HourlyItem } from '@/components/forecast/hourly-item';
import { TooltipProvider } from '@/components/ui/tooltip';
import { HeroCard } from '@/components/weather/hero-card';
import { StatsGrid } from '@/components/weather/stats-grid';
import { heroReadingSize, statCardSize } from '@/components/weather/weather-layout';
import {
  HeroSkeleton,
  StatsSkeleton,
  WeatherSkeleton,
} from '@/components/weather/weather-skeleton';
import { popularLocations } from '@/config/popular-locations';
import { buildHourlyChartRows } from '@/lib/chart-data';
import { getWeekRange } from '@/lib/forecast-week';
import { useSettingsStore } from '@/stores/settings-store';

import { colomboFahrenheit, colomboWeather } from './fixtures/weather/fixtures';

vi.mock('next/dynamic', () => ({ default: () => () => <div /> }));

const noOp = () => undefined;
const location = popularLocations[0];

it.each([
  [colomboWeather, 'fahrenheit', '°C', '°F'],
  [colomboFahrenheit, 'celsius', '°F', '°C'],
] as const)(
  'formats every forecast surface using data units, even when settings say %s',
  (weather, unit, expected, other) => {
    useSettingsStore.getState().setTemperatureUnit(unit);
    const units = weather.meta.units;
    const hour = weather.hourly[0];
    const rows = buildHourlyChartRows([hour]);
    const day = weather.daily[0];
    const { container } = render(
      <TooltipProvider>
        <HeroCard location={location} weather={weather} onRefresh={noOp} />
        <StatsGrid current={weather.current} units={units} timeZone={weather.location.timezone} />
        <ul>
          <HourlyItem hour={hour} unit={units.temperature} now midnight={false} />
        </ul>
        <DailyForecastCard
          day={day}
          today={day.date}
          units={units}
          range={getWeekRange(weather.daily)}
          selected={false}
          onSelect={noOp}
        />
        <section aria-label="Test tooltip">
          <ChartTooltip row={rows[0]} tab="temperature" units={units} />
        </section>
        <section aria-label="Test table">
          <ChartDataTable rows={rows} range="hourly" units={units} period="next hour" />
        </section>
        <ForecastCharts
          units={units}
          hourly={rows}
          daily={[]}
          range="hourly"
          hourlyPeriod="next hour"
          hourlyLoading={false}
          hourlyError={false}
          hourlyStale={false}
          dailyStale={false}
          onRangeChange={noOp}
        />
      </TooltipProvider>,
    );
    expect(screen.getByRole('article', { name: 'Current weather' })).toHaveTextContent(expected);
    expect(
      screen.getByRole('listitem', { name: new RegExp(`^Now, .*?${expected}`) }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /^Today\s*19 Dec/ })).toHaveAccessibleName(
      new RegExp(expected),
    );
    expect(screen.getByRole('img', { name: /Temperature forecast/ })).toHaveAccessibleName(
      new RegExp(expected),
    );
    expect(screen.getByRole('region', { name: 'Test tooltip' })).toHaveTextContent(expected);
    expect(screen.getByRole('region', { name: 'Test table' })).toHaveTextContent(expected);
    expect(container).not.toHaveTextContent(other);
  },
);

it('keeps persisted-unit state out of component formatters', () => {
  const root = join(process.cwd(), 'src');
  const roots = ['components/weather', 'components/forecast', 'app/(app)'];
  for (const folder of roots) {
    for (const entry of readdirSync(join(root, folder), { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !/\.tsx?$/.test(entry.name) || entry.name.includes('.test.')) continue;
      const source = readFileSync(join(entry.parentPath, entry.name), 'utf8');
      expect(source, entry.name).not.toMatch(/\buseTemperatureUnit\s*\(/u);
      if (entry.name !== 'dashboard-content.tsx')
        expect(source, entry.name).not.toContain('@/stores/settings-store');
    }
  }
});

it('shares the hero, stats, daily and chart box sizes and hides skeleton shapes', () => {
  const weather = colomboWeather;
  const day = weather.daily[0];
  const { container } = render(
    <TooltipProvider>
      <div data-testid="real-weather">
        <HeroCard location={location} weather={weather} onRefresh={noOp} />
        <StatsGrid
          current={weather.current}
          units={weather.meta.units}
          timeZone={weather.location.timezone}
        />
        <DailyForecastCard
          day={day}
          today={day.date}
          units={weather.meta.units}
          selected={false}
          onSelect={noOp}
          range={getWeekRange(weather.daily)}
        />
        <ForecastCharts
          units={weather.meta.units}
          hourly={buildHourlyChartRows(weather.hourly)}
          daily={[]}
          range="hourly"
          hourlyPeriod="next day"
          hourlyLoading={false}
          hourlyError={false}
          hourlyStale={false}
          dailyStale={false}
          onRangeChange={noOp}
        />
      </div>
      <WeatherSkeleton />
      <div data-testid="skeleton-primitives">
        <HeroSkeleton />
        <StatsSkeleton />
        <DailyCardsSkeleton />
        <ChartSkeleton />
      </div>
    </TooltipProvider>,
  );
  const real = screen.getByTestId('real-weather');
  const pending = screen.getByTestId('skeleton-primitives');
  for (const root of [real, pending]) {
    expect(root.querySelector('[data-hero-reading]')).toHaveClass(heroReadingSize);
    expect(root.querySelectorAll(`.${statCardSize}`)).toHaveLength(9);
  }
  expect(within(real).getByRole('button', { name: /^Today\s*19 Dec/ })).toHaveClass(dailyCardClass);
  expect(pending.querySelector('.forecast-scroll > div')).toHaveClass(dailyCardClass);
  expect(within(real).getByRole('img', { name: /Temperature forecast/ })).toHaveClass(
    chartHeightClass,
  );
  expect(pending.lastElementChild).toHaveClass(chartHeightClass);
  expect(screen.getByLabelText('Loading current weather and details')).toHaveAttribute(
    'aria-busy',
    'true',
  );
  for (const shape of container.querySelectorAll('[data-slot="skeleton"]'))
    expect(shape).toHaveAttribute('aria-hidden', 'true');
});
