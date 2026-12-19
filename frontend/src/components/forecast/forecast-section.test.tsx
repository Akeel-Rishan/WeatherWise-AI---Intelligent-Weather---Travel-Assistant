import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { popularLocations } from '@/config/popular-locations';
import { getHourlyForDate } from '@/lib/api/weather';
import { useSettingsStore } from '@/stores/settings-store';
import { colomboHourly, colomboWeather, nullForecast } from '@/test/fixtures/weather/fixtures';
import { ApiError } from '@/types/api';
import type { HourlyWeather } from '@/types/weather';

import { ForecastSection } from './forecast-section';
import { ForecastSkeleton } from './forecast-skeleton';

vi.mock('@/lib/api/weather', () => ({ getHourlyForDate: vi.fn() }));
vi.mock('next/dynamic', () => ({
  default: () =>
    function MockPlot() {
      return <div data-testid="lazy-chart" />;
    },
}));
const get = vi.mocked(getHourlyForDate);
const [colombo, kandy] = popularLocations;
let client: QueryClient;

function wrap(child: React.ReactNode) {
  return <QueryClientProvider client={client}>{child}</QueryClientProvider>;
}

beforeEach(() => {
  useSettingsStore.getState().reset();
  get.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } } });
});

afterEach(() => client.clear());

it('reserves the first-load section without making a date request', () => {
  render(wrap(<ForecastSkeleton />));
  expect(screen.getByRole('heading', { name: 'Forecast' })).toBeVisible();
  expect(screen.getByRole('status', { name: 'Loading forecast' })).toBeVisible();
  expect(get).not.toHaveBeenCalled();
});

it('shows five daily cards, fetches their complete day on selection, and reuses it after deselecting', async () => {
  let finish: (response: HourlyWeather) => void = () => undefined;
  get.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const user = userEvent.setup();
  render(wrap(<ForecastSection location={colombo} weather={colomboWeather} />));
  const daily = screen.getByRole('group', { name: '5-day forecast' });
  expect(within(daily).getAllByRole('button')).toHaveLength(5);
  expect(within(daily).getByRole('button', { name: /^Today, 19 Dec/ })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  expect(
    within(daily)
      .getByRole('button', { name: /^Monday, 21 Dec/ })
      .querySelector('[data-temperature-range]'),
  ).toBeInTheDocument();
  const tomorrow = within(daily).getByRole('button', { name: /^Tomorrow, 20 Dec/ });
  await user.click(tomorrow);
  expect(tomorrow).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('heading', { name: 'Sunday, 20 Dec · hourly' })).toBeVisible();
  expect(screen.getByRole('status', { name: 'Loading hourly forecast' })).toBeVisible();
  expect(get).toHaveBeenCalledExactlyOnceWith(
    { lat: colombo.latitude, lon: colombo.longitude, unit: 'celsius', date: '2026-12-20' },
    { signal: expect.any(AbortSignal) },
  );
  await act(async () => finish(colomboHourly));
  const region = await screen.findByRole('region', { name: 'Sunday, 20 Dec · hourly' });
  const items = within(region).getAllByRole('listitem');
  expect(items).toHaveLength(24);
  expect(items[0]).toHaveTextContent('12 AM');
  expect(items[23]).toHaveTextContent('11 PM');
  await user.click(tomorrow);
  expect(tomorrow).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('heading', { name: 'Next 24 hours' })).toBeVisible();
  await user.click(tomorrow);
  expect(screen.getByRole('region', { name: 'Sunday, 20 Dec · hourly' })).toBeVisible();
  expect(get).toHaveBeenCalledOnce();
});

it('shows the date validation error with Retry and Back without removing the daily cards', async () => {
  const user = userEvent.setup();
  const message = 'Date must be between 2026-12-19 and 2026-12-25 for this location';
  get
    .mockRejectedValueOnce(new ApiError({ code: 'VALIDATION_ERROR', message }, 400))
    .mockResolvedValueOnce(colomboHourly);
  const outsideDate = {
    ...colomboWeather,
    daily: [
      ...colomboWeather.daily.slice(0, 4),
      { ...colomboWeather.daily[4], date: '2027-01-01', weekday: 'Fri' as const },
    ],
  };
  render(wrap(<ForecastSection location={colombo} weather={outsideDate} />));
  const card = screen.getByRole('button', { name: /^Friday, 1 Jan/ });
  await user.click(card);
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(get).toHaveBeenCalledOnce();
  expect(card).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  await user.click(screen.getByRole('button', { name: 'Back to next 24 hours' }));
  expect(screen.getByRole('heading', { name: 'Next 24 hours' })).toBeVisible();
});

it('retains the selected day during a unit change and resets selection for a different location', async () => {
  const user = userEvent.setup();
  get
    .mockResolvedValueOnce(colomboHourly)
    .mockImplementationOnce(() => new Promise(() => undefined));
  const view = render(wrap(<ForecastSection location={colombo} weather={nullForecast} />));
  expect(screen.getByRole('button', { name: /^Today, 19 Dec, .*rain —/ })).toBeVisible();
  await user.click(screen.getByRole('button', { name: /^Tomorrow, 20 Dec/ }));
  await screen.findByRole('region', { name: 'Sunday, 20 Dec · hourly' });
  act(() => useSettingsStore.getState().setTemperatureUnit('fahrenheit'));
  expect(screen.queryByRole('status', { name: 'Loading hourly forecast' })).toBeNull();
  expect(screen.getByRole('region', { name: 'Sunday, 20 Dec · hourly' })).toBeVisible();
  view.rerender(wrap(<ForecastSection location={kandy} weather={colomboWeather} />));
  expect(screen.getByRole('heading', { name: 'Next 24 hours' })).toBeVisible();
  expect(screen.getByRole('button', { name: /^Tomorrow, 20 Dec/ })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  expect(get).toHaveBeenCalledTimes(2);
});
