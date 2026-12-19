import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@/components/ui/tooltip';
import { popularLocations } from '@/config/popular-locations';
import {
  aucklandWeather,
  colomboFahrenheit,
  colomboWeather,
  nullWeather,
} from '@/test/fixtures/weather/fixtures';

import { HeroCard } from './hero-card';

afterEach(() => vi.useRealTimers());

function showHero(weather = colomboWeather, location = popularLocations[0]) {
  const refresh = vi.fn();
  const view = render(
    <TooltipProvider>
      <HeroCard location={location} weather={weather} onRefresh={refresh} />
    </TooltipProvider>,
  );
  return { refresh, ...view };
}

it.each([
  [colomboWeather, '28°C', '31°C', '29°C', '25°C'],
  [colomboFahrenheit, '83°F', '87°F', '85°F', '77°F'],
] as const)(
  'shows the backend temperatures in their supplied unit',
  (weather, temperature, feels, high, low) => {
    showHero(weather);
    expect(screen.getByText(temperature)).toBeInTheDocument();
    expect(screen.getByText(feels)).toBeInTheDocument();
    expect(
      screen.getByText((_, element) => element?.textContent === 'H ' + high + ' ·  L ' + low),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Overcast' })).toBeInTheDocument();
  },
);

it('shows missing rain probability and gives the stale badge a keyboard-accessible explanation', async () => {
  const user = userEvent.setup();
  showHero({ ...nullWeather, meta: { ...nullWeather.meta, stale: true } });
  expect(within(screen.getByRole('button', { name: /Rain chance/ })).getByText('—')).toBeVisible();
  const saved = screen.getByRole('button', { name: 'Saved data' });
  await user.tab();
  expect(screen.getByRole('button', { name: 'Change' })).toHaveFocus();
  await user.tab();
  expect(screen.getByRole('button', { name: 'Refresh weather' })).toHaveFocus();
  await user.tab();
  await user.tab();
  await user.tab();
  expect(saved).toHaveFocus();
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Showing the last saved data');
});

it('reads the live clock in Auckland and displays the age of the fetched data', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-19T05:03:44Z'));
  showHero(aucklandWeather, { ...popularLocations[0], name: 'Auckland' });
  expect(screen.getByLabelText('Local time in Pacific/Auckland')).toHaveTextContent('6:03 PM');
  expect(screen.getByText(/Saturday, 19 December/)).toBeInTheDocument();
  expect(screen.getByText('Pacific/Auckland · UTC+13')).toBeInTheDocument();
  expect(screen.getByText('Updated 3 min ago')).toBeInTheDocument();
  expect(screen.queryByText('Saved data')).toBeNull();
});
