import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@/components/ui/tooltip';
import { popularLocations } from '@/config/popular-locations';
import { getWeatherOverview } from '@/lib/api/weather';
import { useLocationStore } from '@/stores/location-store';
import { useSettingsStore } from '@/stores/settings-store';
import { colomboFahrenheit, colomboWeather } from '@/test/fixtures/weather/fixtures';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';
import type { WeatherOverview } from '@/types/weather';

import { DashboardContent } from './dashboard-content';

vi.mock('@/components/layout/system-status', () => ({
  SystemStatus: ({ compact }: { compact?: boolean }) => (
    <div>{compact ? 'API connected' : 'System status'}</div>
  ),
}));
vi.mock('@/components/forecast/forecast-section', () => ({
  ForecastSection: () => <div>Forecast section</div>,
}));
vi.mock('@/lib/api/weather', () => ({ getWeatherOverview: vi.fn() }));
const getOverview = vi.mocked(getWeatherOverview);
const [colombo, kandy] = popularLocations;

const kandyWeather: WeatherOverview = {
  ...colomboWeather,
  location: {
    ...colomboWeather.location,
    requestedLatitude: kandy.latitude,
    requestedLongitude: kandy.longitude,
  },
  current: { ...colomboWeather.current, temperature: 24 },
};

let client: QueryClient;
function renderDashboard() {
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <DashboardContent />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function hydrate(location: Location | null) {
  useLocationStore.setState({ selectedLocation: location, recentLocations: [] });
  await useLocationStore.persist.rehydrate();
}

beforeEach(() => {
  getOverview.mockReset().mockResolvedValue(colomboWeather);
  useSettingsStore.getState().reset();
});
afterEach(() => {
  client?.clear();
  vi.restoreAllMocks();
});

it('waits for persistence, displays a weather skeleton, and never flashes the empty state', async () => {
  let complete: (value: WeatherOverview) => void = () => undefined;
  getOverview.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  useLocationStore.getState().selectLocation(colombo);
  renderDashboard();
  expect(screen.getByLabelText('Loading selected location')).toBeVisible();
  expect(screen.queryByText('Where do you want the forecast for?')).toBeNull();
  expect(getOverview).not.toHaveBeenCalled();
  await act(async () => {
    await useLocationStore.persist.rehydrate();
  });
  expect(screen.getByLabelText('Loading weather')).toBeVisible();
  expect(screen.queryByText('Where do you want the forecast for?')).toBeNull();
  await act(async () => complete(colomboWeather));
  const hero = await screen.findByRole('article', { name: 'Current weather' });
  expect(within(hero).getByText('28°C')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Weather details' })).toBeVisible();
  expect(screen.getByText('API connected')).toBeVisible();
  expect(document.title).toBe('Colombo, 28° · WeatherWise AI');
  expect(
    screen.getByText('Weather updated for Colombo: 28 degrees, overcast.'),
  ).toBeInTheDocument();
});

it('keeps the location picker for an empty Dashboard and focuses the place after a preset is selected', async () => {
  getOverview.mockResolvedValueOnce(kandyWeather);
  await hydrate(null);
  renderDashboard();
  expect(
    screen.getByRole('heading', { name: 'Where do you want the forecast for?' }),
  ).toBeVisible();
  expect(screen.getByText('System status')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Kandy' }));
  const heading = await screen.findByRole('heading', { name: 'Kandy' });
  expect(heading).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Change' })).toBeVisible();
  expect(screen.queryByText('System status')).toBeNull();
});

it('shows a blocking error with Retry on initial failure, then renders the forecast', async () => {
  getOverview.mockRejectedValueOnce(
    new ApiError({ code: 'VALIDATION_ERROR', message: 'Invalid request' }, 400),
  );
  await hydrate(colombo);
  renderDashboard();
  expect(await screen.findByText("That location can't be used for a forecast.")).toBeVisible();
  expect(screen.getByRole('button', { name: 'Choose another location' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('article', { name: 'Current weather' })).toBeVisible();
  expect(getOverview).toHaveBeenCalledTimes(2);
});

it('keeps the forecast with a non-blocking refresh error and reports unchanged data after retrying', async () => {
  const notify = vi.spyOn(toast, 'info').mockReturnValue('weather-toast');
  getOverview
    .mockResolvedValueOnce(colomboWeather)
    .mockRejectedValueOnce(new ApiError({ code: 'NETWORK_ERROR', message: 'Offline' }))
    .mockRejectedValueOnce(new ApiError({ code: 'NETWORK_ERROR', message: 'Offline' }))
    .mockRejectedValueOnce(new ApiError({ code: 'NETWORK_ERROR', message: 'Offline' }));
  await hydrate(colombo);
  renderDashboard();
  const hero = await screen.findByRole('article', { name: 'Current weather' });
  const refresh = within(hero).getByRole('button', { name: 'Refresh weather' });
  await userEvent.click(refresh);
  expect(await screen.findByText("Couldn't refresh. Showing the last loaded data.")).toBeVisible();
  expect(within(hero).getByText('28°C')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Weather details' })).toBeVisible();
  await userEvent.click(refresh);
  await waitFor(() => expect(notify).toHaveBeenCalledWith('Already showing the latest data'));
  expect(screen.queryByText("Couldn't refresh. Showing the last loaded data.")).toBeNull();
});

it('hides a previous location while retaining readings during a unit change for the same cell', async () => {
  let resolveUnit: (value: WeatherOverview) => void = () => undefined;
  let resolveLocation: (value: WeatherOverview) => void = () => undefined;
  getOverview
    .mockResolvedValueOnce(colomboWeather)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveUnit = resolve;
        }),
    )
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLocation = resolve;
        }),
    );
  await hydrate(colombo);
  renderDashboard();
  const hero = await screen.findByRole('article', { name: 'Current weather' });
  const announcement = screen.getByText('Weather updated for Colombo: 28 degrees, overcast.');
  act(() => useSettingsStore.getState().setTemperatureUnit('fahrenheit'));
  expect(hero).toHaveAttribute('data-updating', 'true');
  expect(within(hero).getByText('28°C')).toBeInTheDocument();
  expect(screen.queryByLabelText('Loading weather')).toBeNull();
  await act(async () => resolveUnit(colomboFahrenheit));
  expect(await within(hero).findByText('83°F')).toBeInTheDocument();
  expect(announcement).toHaveTextContent('Weather updated for Colombo: 28 degrees, overcast.');
  act(() => useLocationStore.getState().selectLocation(kandy));
  expect(screen.getByLabelText('Loading weather')).toBeVisible();
  expect(screen.queryByRole('article', { name: 'Current weather' })).toBeNull();
  expect(document.title).toBe('Kandy · WeatherWise AI');
  await act(async () =>
    resolveLocation({
      ...kandyWeather,
      current: { ...kandyWeather.current, temperature: 75.2 },
      meta: colomboFahrenheit.meta,
    }),
  );
  expect(await screen.findByRole('heading', { name: 'Kandy' })).toBeVisible();
  expect(screen.getByText('Weather updated for Kandy: 75 degrees, overcast.')).toBeInTheDocument();
});
