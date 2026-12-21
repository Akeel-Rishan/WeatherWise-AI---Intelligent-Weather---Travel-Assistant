import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Profiler } from 'react';
import { toast } from 'sonner';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LiveRegion } from '@/components/feedback/live-region';
import { OfflineBanner } from '@/components/feedback/offline-banner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { popularLocations } from '@/config/popular-locations';
import { getWeatherOverview } from '@/lib/api/weather';
import { getAiSummary } from '@/lib/api/summary';
import { summaryFixture } from '@/test/fixtures/weather/summary';
import { shouldRetryQuery } from '@/lib/query-client';
import { useLocationStore } from '@/stores/location-store';
import { useSettingsStore } from '@/stores/settings-store';
import { colomboFahrenheit, colomboWeather } from '@/test/fixtures/weather/fixtures';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';
import type { WeatherOverview } from '@/types/weather';

import { DashboardContent } from './dashboard-content';

const commits = vi.hoisted(() => ({ chart: vi.fn(), stats: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/weather/stats-grid', async (original) => {
  const actual = await original<typeof import('@/components/weather/stats-grid')>();
  return {
    ...actual,
    StatsGrid: (props: React.ComponentProps<typeof actual.StatsGrid>) => {
      commits.stats();
      return <actual.StatsGrid {...props} />;
    },
  };
});
vi.mock('@/components/layout/system-status', () => ({
  SystemStatus: ({ compact }: { compact?: boolean }) => (
    <div>{compact ? 'API connected' : 'System status'}</div>
  ),
}));
vi.mock('@/components/forecast/forecast-section', () => ({
  ForecastSection: () => (
    <Profiler id="forecast" onRender={commits.chart}>
      <div>Forecast section</div>
    </Profiler>
  ),
}));
vi.mock('@/lib/api/weather', () => ({ getWeatherOverview: vi.fn() }));
vi.mock('@/lib/api/summary', () => ({ getAiSummary: vi.fn() }));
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
  client = new QueryClient({
    defaultOptions: { queries: { retry: shouldRetryQuery, retryDelay: 0, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <LiveRegion>
          <OfflineBanner />
          <DashboardContent />
        </LiveRegion>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function hydrate(location: Location | null) {
  useLocationStore.setState({ selectedLocation: location, recentLocations: [] });
  await useLocationStore.persist.rehydrate();
}

beforeEach(async () => {
  onlineManager.setOnline(true);
  commits.chart.mockClear();
  commits.stats.mockClear();
  getOverview.mockReset().mockResolvedValue(colomboWeather);
  vi.mocked(getAiSummary)
    .mockReset()
    .mockImplementation(async ({ unit }) =>
      unit === 'celsius'
        ? summaryFixture
        : {
            ...summaryFixture,
            summary: {
              text: 'Clouds linger through the afternoon, with temperatures reaching 83°F.',
            },
            basis: {
              ...summaryFixture.basis,
              unit,
              units: { ...summaryFixture.basis.units, temperature: '°F' },
            },
          },
    );
  useSettingsStore.getState().setTemperatureUnit('celsius');
  await useSettingsStore.persist.rehydrate();
});
afterEach(() => {
  client?.clear();
  onlineManager.setOnline(true);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each([
  { mode: 'fresh', saved: false, offline: false, preload: true, text: null },
  { mode: 'saved', saved: true, offline: false, preload: true, text: 'Saved data' },
  {
    mode: 'offline and saved',
    saved: true,
    offline: true,
    preload: true,
    text: "You're offline. Showing saved data where available.",
  },
  {
    mode: 'offline without saved data',
    saved: false,
    offline: true,
    preload: false,
    text: "You're offline. Showing saved data where available.",
  },
])(
  'provides a single weather status in the $mode state',
  async ({ saved, offline, preload, text }) => {
    getOverview.mockResolvedValue({
      ...colomboWeather,
      meta: { ...colomboWeather.meta, stale: saved },
    });
    await hydrate(colombo);
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(preload || !offline);
    if (!preload && offline) onlineManager.setOnline(false);
    const { container } = renderDashboard();
    if (preload) await screen.findByRole('article', { name: 'Current weather' });
    if (preload && offline) {
      act(() => {
        online.mockReturnValue(false);
        window.dispatchEvent(new Event('offline'));
      });
    }
    for (const message of [
      'Saved data',
      "You're offline. Showing saved data where available.",
      "Couldn't refresh. Showing the last loaded data.",
    ]) {
      const matches = within(container).queryAllByText(message);
      const visible = matches.filter((item) => !item.hasAttribute('data-weather-live'));
      expect(visible).toHaveLength(message === text ? 1 : 0);
    }
    if (!preload)
      expect(screen.getByRole('heading', { name: 'No saved forecast for Colombo' })).toBeVisible();
    expect(container).not.toHaveTextContent(/NaN|undefined/);
    expect(getOverview).toHaveBeenCalledTimes(preload ? 1 : 0);
  },
);

it('ticks the local clock without re-rendering the stats grid or forecast section', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-19T05:00:00Z'));
  await hydrate(colombo);
  renderDashboard();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  const clock = screen.getByLabelText('Local time in Asia/Colombo');
  const reading = clock.getAttribute('datetime');
  commits.stats.mockClear();
  commits.chart.mockClear();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(clock.getAttribute('datetime')).not.toBe(reading);
  expect(commits.stats).not.toHaveBeenCalled();
  expect(commits.chart).not.toHaveBeenCalled();
  expect(getOverview).toHaveBeenCalledOnce();
});

it('waits for persistence, displays a weather skeleton, and never flashes the empty state', async () => {
  const hydration = vi.spyOn(useLocationStore.persist, 'hasHydrated').mockReturnValue(false);
  let complete: (value: WeatherOverview) => void = () => undefined;
  getOverview.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  useLocationStore.getState().selectLocation(colombo);
  renderDashboard();
  const reserve = screen.getByLabelText('Loading weather for Colombo');
  expect(reserve).toHaveAttribute('aria-busy', 'true');
  expect(reserve.querySelector('[data-slot="skeleton"]')).not.toBeVisible();
  expect(screen.queryByText('Where do you want the forecast for?')).toBeNull();
  expect(getOverview).not.toHaveBeenCalled();
  await act(async () => {
    hydration.mockReturnValue(true);
    await useLocationStore.persist.rehydrate();
  });
  await waitFor(() => expect(reserve.querySelector('[data-slot="skeleton"]')).toBeVisible());
  expect(screen.queryByText('Where do you want the forecast for?')).toBeNull();
  await act(async () => complete(colomboWeather));
  const hero = await screen.findByRole('article', { name: 'Current weather' });
  expect(within(hero).getByText('28°C')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Weather details' })).toBeVisible();
  expect(screen.getByText('API connected')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Data sources and credits' })).toHaveAttribute(
    'href',
    '/about#data-sources',
  );
  expect(document.title).toBe('Colombo, 28°C · WeatherWise AI');
  expect(
    await screen.findByText('Weather updated for Colombo: 28°C, overcast.'),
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
    new ApiError({ code: 'INVALID_RESPONSE', message: 'Bad JSON' }, 200),
  );
  await hydrate(colombo);
  renderDashboard();
  expect(await screen.findByRole('heading', { name: 'Unexpected response' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Choose another location' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('article', { name: 'Current weather' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Colombo' })).toHaveFocus();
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
  const summary = await screen.findByRole('region', { name: 'This afternoon' });
  expect(hero.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(getOverview.mock.invocationCallOrder[0]).toBeLessThan(
    vi.mocked(getAiSummary).mock.invocationCallOrder[0],
  );
  const announcement = screen.getByText('Weather updated for Colombo: 28°C, overcast.');
  act(() => useSettingsStore.getState().requestUnit('fahrenheit'));
  expect(screen.queryByRole('region', { name: 'This afternoon' })).toBeNull();
  expect(screen.getByLabelText('Loading weather summary')).toBeInTheDocument();
  expect(hero).toHaveAttribute('data-updating', 'true');
  expect(within(hero).getByText('28°C')).toBeInTheDocument();
  expect(screen.queryByLabelText('Loading weather for Colombo')).toBeNull();
  await act(async () => resolveUnit(colomboFahrenheit));
  expect(await within(hero).findByText('83°F')).toBeInTheDocument();
  expect(await screen.findByText(/temperatures reaching 83°F/)).toBeVisible();
  expect(screen.queryByText(/temperatures reaching 28°C/)).toBeNull();
  expect(announcement).toHaveTextContent('Weather updated for Colombo: 83°F, overcast.');
  act(() => useLocationStore.getState().selectLocation(kandy));
  expect(screen.getByLabelText('Loading weather for Kandy')).toHaveAttribute('aria-busy', 'true');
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
  expect(screen.getByText('Weather updated for Kandy: 75°F, overcast.')).toBeInTheDocument();
});

it('rolls a failed unit switch back and retries it without losing the previous forecast', async () => {
  const notify = vi.spyOn(toast, 'error').mockReturnValue('unit-toast');
  getOverview
    .mockResolvedValueOnce(colomboWeather)
    .mockRejectedValueOnce(new ApiError({ code: 'INVALID_RESPONSE', message: 'Bad JSON' }, 200))
    .mockResolvedValueOnce(colomboFahrenheit);
  await hydrate(colombo);
  renderDashboard();
  const hero = await screen.findByRole('article', { name: 'Current weather' });
  act(() => useSettingsStore.getState().requestUnit('fahrenheit'));
  await waitFor(() =>
    expect(notify).toHaveBeenCalledWith(
      "Couldn't switch to °F. Still showing °C.",
      expect.objectContaining({ action: expect.objectContaining({ label: 'Retry' }) }),
    ),
  );
  expect(useSettingsStore.getState()).toMatchObject({
    temperatureUnit: 'celsius',
    requestedUnit: null,
  });
  expect(hero).toHaveTextContent('28°C');
  expect(screen.queryByText("Couldn't refresh. Showing the last loaded data.")).toBeNull();
  const action = notify.mock.calls[0][1]?.action;
  if (!action || typeof action !== 'object' || !('onClick' in action))
    throw new Error('Retry action missing');
  render(
    <button type="button" onClick={action.onClick}>
      Retry unit change
    </button>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Retry unit change' }));
  expect(await within(hero).findByText('83°F')).toBeVisible();
  expect(useSettingsStore.getState().temperatureUnit).toBe('fahrenheit');
  expect(getOverview.mock.calls.map(([params]) => params.unit)).toEqual([
    'celsius',
    'fahrenheit',
    'fahrenheit',
  ]);
});
