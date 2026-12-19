import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { TooltipProvider } from '@/components/ui/tooltip';
import { colomboWeather, nullWeather } from '@/test/fixtures/weather/fixtures';
import { uvLevels } from '@/types/weather';

import { StatsGrid } from './stats-grid';
import { UvCard } from './uv-card';

function showGrid({ current, meta, location } = colomboWeather) {
  return render(
    <TooltipProvider>
      <StatsGrid current={current} units={meta.units} timeZone={location.timezone} />
    </TooltipProvider>,
  );
}

it('renders nine named metrics and rotates the wind arrow toward travel', () => {
  const weather = {
    ...colomboWeather,
    current: {
      ...colomboWeather.current,
      wind: { speed: 14, gusts: 28, directionDegrees: 225, directionCompass: 'SW' as const },
    },
  };
  showGrid(weather);
  const titles = [
    'Feels like',
    'Humidity',
    'Wind',
    'Rain probability',
    'UV index',
    'Pressure',
    'Visibility',
    'Cloud cover',
    'Sunrise and sunset',
  ];
  expect(screen.getAllByRole('article')).toHaveLength(titles.length);
  for (const label of titles) expect(screen.getByRole('article', { name: label })).toBeVisible();
  const compass = screen.getByRole('img', { name: 'Wind from the southwest at 14 km/h' });
  expect(compass.querySelector('[data-wind-bearing]')).toHaveStyle({ transform: 'rotate(45deg)' });
  expect(screen.getByText('Gusts 28 km/h')).toBeVisible();
  expect(
    within(screen.getByRole('article', { name: 'Humidity' })).getByText('72 percent'),
  ).toBeInTheDocument();
});

it('renders missing metrics without undefined or NaN and handles the feels-like dead zone', () => {
  const { container } = showGrid({
    ...nullWeather,
    current: { ...nullWeather.current, feelsLike: 29 },
  });
  expect(screen.getByText('Similar to actual')).toBeVisible();
  for (const name of ['Visibility', 'UV index', 'Rain probability', 'Wind']) {
    expect(within(screen.getByRole('article', { name })).getByText('—')).toBeVisible();
  }
  expect(screen.getByText('Not available')).toBeVisible();
  expect(screen.getByText('0.0 mm now')).toBeVisible();
  expect(container).not.toHaveTextContent(/NaN|undefined/);
});

it.each(uvLevels)('highlights only the UV segment reported by the API (%s)', (level) => {
  const { container } = render(
    <TooltipProvider>
      <UvCard uvIndex={0} uvLevel={{ level, label: 'Reported level' }} isDay={false} />
    </TooltipProvider>,
  );
  expect(container.querySelectorAll('[data-active="true"]')).toHaveLength(1);
  expect(container.querySelector('[data-active="true"]')).toHaveAttribute('data-uv-level', level);
  expect(screen.getByText('Reported level · No UV at night')).toBeVisible();
});
