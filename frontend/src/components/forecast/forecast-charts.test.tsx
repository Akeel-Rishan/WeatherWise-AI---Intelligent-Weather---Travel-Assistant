import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { buildDailyChartRows, buildHourlyChartRows } from '@/lib/chart-data';
import { colomboWeather, nullForecast } from '@/test/fixtures/weather/fixtures';

import type { ForecastRange } from './chart-presentation';
import { ForecastCharts } from './forecast-charts';

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockPlot() {
      return <div data-testid="plot" />;
    },
}));

function Charts({ unavailable = false, withAmount = false, saved = false } = {}) {
  const [range, setRange] = useState<ForecastRange>('hourly');
  const weather = unavailable ? nullForecast : colomboWeather;
  const hours = buildHourlyChartRows(weather.hourly, { nowLocalIso: weather.current.observedAt });
  if (withAmount) hours[0] = { ...hours[0], precipitation: 1.3 };
  return (
    <ForecastCharts
      hourly={hours}
      daily={buildDailyChartRows(weather.daily)}
      units={weather.meta.units}
      range={range}
      hourlyPeriod="Next 24 hours"
      hourlyLoading={false}
      hourlyError={false}
      hourlyStale={saved}
      dailyStale={false}
      onRangeChange={setRange}
    />
  );
}

it('labels both charts, exposes the same rows in a table, and switches to the daily range', async () => {
  const user = userEvent.setup();
  render(<Charts saved />);
  const temperature = screen.getByRole('img', {
    name: /Temperature forecast for Next 24 hours.*saved data.*Low.*High/,
  });
  expect(within(temperature).getByTestId('plot')).toBeInTheDocument();
  await user.click(screen.getByText('View data as table'));
  const table = screen.getByRole('table', { name: 'Weather readings for Next 24 hours' });
  expect(within(table).getAllByRole('row')).toHaveLength(25);
  expect(within(table).getAllByRole('cell', { name: '28.4°C' }).length).toBeGreaterThan(0);
  expect(within(table).getAllByRole('cell', { name: '34%' }).length).toBeGreaterThan(0);
  await user.click(screen.getByRole('tab', { name: 'Rain' }));
  expect(
    screen.getByRole('img', { name: /Rain forecast for Next 24 hours.*Peak rain chance/ }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: '5-day' }));
  expect(
    screen.getByRole('img', { name: /Rain forecast for the next 5 days/ }),
  ).toBeInTheDocument();
  if (!screen.queryByRole('table')) await user.click(screen.getByText('View data as table'));
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(6);
});

it('shows unavailable probabilities while keeping the precipitation-amount chart and never claims no rain for nulls', async () => {
  const user = userEvent.setup();
  render(<Charts unavailable withAmount />);
  await user.click(screen.getByRole('tab', { name: 'Rain' }));
  expect(screen.getByText('Rain probability isn’t available for this period.')).toBeVisible();
  expect(screen.getByTestId('plot')).toBeInTheDocument();
  expect(screen.getByText('1.3 mm across available readings')).toBeVisible();
  expect(screen.queryByText('No rain expected in this period.')).toBeNull();
  expect(screen.getByRole('img', { name: /Rain probability unavailable/ })).toBeInTheDocument();
});
