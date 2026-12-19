import { QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LiveRegion } from '@/components/feedback/live-region';
import { TooltipProvider } from '@/components/ui/tooltip';
import { popularLocations } from '@/config/popular-locations';
import type { MapPointDetails } from '@/hooks/use-map-point';
import { useMapTiles } from '@/hooks/use-map-tiles';
import { createQueryClient } from '@/lib/query-client';
import { useLocationStore } from '@/stores/location-store';
import { colomboFahrenheit, nullWeather } from '@/test/fixtures/weather/fixtures';
import { ApiError } from '@/types/api';
import { locationSchema } from '@/types/location';

import { MapControls } from './map-controls';
import { MapPreviewCard } from './map-preview-card';
import { PointWeatherSummary } from './point-weather-summary';
import { WeatherMapPageContent } from './weather-map-page';

const mocks = vi.hoisted(() => ({
  query: '',
  replace: vi.fn(),
  push: vi.fn(),
  flyTo: vi.fn(),
  fail: false,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => mocks,
  usePathname: () => '/map',
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock('leaflet', () => ({ divIcon: vi.fn() }));
vi.mock('react-leaflet', () => ({}));
vi.mock('./weather-map-inner', () => ({
  WeatherMapInner: ({ variant, popup, target, onPin }: import('./map-types').WeatherMapProps) => {
    if (mocks.fail) throw new Error('Mock map failure');
    if (target) mocks.flyTo(target.point, target.zoom);
    return (
      <div data-testid="mock-map" data-variant={variant}>
        <button onClick={() => onPin?.({ lat: 7.2906, lon: 80.6337 }, 3)}>Mock map click</button>
        {popup?.content}
      </div>
    );
  },
}));
vi.mock('@/lib/api/weather', () => ({ getWeatherOverview: vi.fn(async () => colomboFahrenheit) }));
vi.mock('@/lib/api/locations', () => ({
  reverseGeocode: vi.fn(async () => ({ location: popularLocations[0], cached: true })),
}));

const place = popularLocations[0];
const point = { lat: 6.9271, lon: 79.8612 };
const client = createQueryClient();
const weather: MapPointDetails['weather'] = {
  data: colomboFahrenheit,
  error: null,
  isLoading: false,
  isError: false,
  isFetching: false,
  isPlaceholderData: false,
  refetch: vi.fn(async () => undefined),
};
const details: MapPointDetails = {
  point,
  location: place,
  weather,
  status: 'ready',
  reverse: { isLoading: false, isError: false, isFetching: false },
};

function providers(component: ReactNode) {
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <LiveRegion>{component}</LiveRegion>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

beforeEach(async () => {
  mocks.query = '';
  mocks.fail = false;
  vi.clearAllMocks();
  client.clear();
  useLocationStore.setState({ selectedLocation: null, recentLocations: [] });
  await useLocationStore.persist.rehydrate();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('renders response units and nulls, promotes a real place, and links to History without a date range', async () => {
  const user = userEvent.setup();
  const success = vi.spyOn(toast, 'success');
  const copied = vi.fn(async () => undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: copied },
  });
  render(
    providers(
      <PointWeatherSummary
        details={{
          ...details,
          weather: {
            ...weather,
            data: {
              ...nullWeather,
              current: colomboFahrenheit.current,
              meta: { ...colomboFahrenheit.meta, stale: true },
            },
          },
        }}
        variant="full"
      />,
    ),
  );
  expect(screen.getByText('83.1°F')).toBeVisible();
  expect(screen.getByText('Local time')).toBeVisible();
  expect(screen.getByText('Saved data')).toBeVisible();
  expect(screen.getByText('UV index')).toBeVisible();
  expect(document.body).not.toHaveTextContent(/NaN|undefined/);
  const link = new URL(
    screen.getByRole('link', { name: 'Weather history' }).getAttribute('href')!,
    'http://localhost',
  );
  expect(link.pathname).toBe('/history');
  expect(link.searchParams.get('lat')).toBe('6.9271');
  expect(link.searchParams.has('start')).toBe(false);
  await user.click(screen.getByRole('button', { name: 'Set as my location' }));
  expect(locationSchema.parse(useLocationStore.getState().selectedLocation)).toMatchObject({
    name: 'Colombo',
    latitude: 6.9271,
  });
  expect(success).toHaveBeenCalledWith('Location set to Colombo, Sri Lanka');
  await user.click(screen.getByRole('button', { name: 'Copy coordinates' }));
  expect(copied).toHaveBeenCalledWith('6.9271°N, 79.8612°E');
});

it('renders the compact error with the usual retry control', async () => {
  const user = userEvent.setup();
  const failed = {
    ...weather,
    data: undefined,
    isError: true,
    error: new ApiError({ code: 'UPSTREAM_ERROR', message: 'Unavailable' }, 502),
  };
  render(
    providers(
      <PointWeatherSummary
        details={{ ...details, status: 'error', weather: failed }}
        variant="compact"
      />,
    ),
  );
  expect(screen.getByText('Weather provider unavailable')).toBeVisible();
  expect(screen.queryByText('Local time')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  expect(failed.refetch).toHaveBeenCalledOnce();
});

it('shows accessible controls, clamps zoom actions at the limits and can drop a centered pin', async () => {
  const user = userEvent.setup();
  const commands = { zoomIn: vi.fn(), zoomOut: vi.fn(), center: () => point };
  const onDrop = vi.fn();
  const view = render(
    providers(
      <MapControls
        commands={commands}
        zoom={2}
        locateStatus="requesting"
        hasSelection={false}
        onLocate={vi.fn()}
        onSelected={vi.fn()}
        onDrop={onDrop}
      />,
    ),
  );
  expect(screen.getByRole('button', { name: 'Zoom out' })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('button', { name: 'Find my location' })).toHaveAttribute(
    'aria-busy',
    'true',
  );
  expect(screen.getByRole('button', { name: 'Go to selected location' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await user.click(screen.getByRole('button', { name: 'Drop pin at map center' }));
  expect(onDrop).toHaveBeenCalledWith(point, 2);
  view.rerender(
    providers(
      <MapControls
        commands={commands}
        zoom={18}
        locateStatus="idle"
        hasSelection
        onLocate={vi.fn()}
        onSelected={vi.fn()}
        onDrop={onDrop}
      />,
    ),
  );
  expect(screen.getByRole('button', { name: 'Zoom in' })).toHaveAttribute('aria-disabled', 'true');
  await user.click(screen.getByRole('button', { name: 'Zoom out' }));
  expect(commands.zoomOut).toHaveBeenCalledOnce();
});

it('mounts the dashboard preview only near the viewport and navigates on a map click', async () => {
  let intersect: () => void = () => undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit) {
        expect(options.rootMargin).toBe('200px');
        intersect = () =>
          callback(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
      }
      observe() {}
      disconnect() {}
    },
  );
  render(providers(<MapPreviewCard location={place} />));
  const card = screen.getByRole('heading', { name: 'Location map' });
  expect(card).toBeVisible();
  expect(screen.getByRole('link', { name: 'Open full map' })).toHaveAttribute('href', '/map');
  expect(screen.queryByTestId('mock-map')).not.toBeInTheDocument();
  act(intersect);
  expect(await screen.findByTestId('mock-map')).toHaveAttribute('data-variant', 'preview');
  fireEvent.click(screen.getByRole('button', { name: 'Mock map click' }));
  expect(mocks.push).toHaveBeenCalledWith('/map?pin=7.2906,80.6337');
});

it('opens the initial pin, clears on global selection and leaves details visible on an isolated map crash', async () => {
  mocks.query = 'pin=6.9271,79.8612';
  const view = render(providers(<WeatherMapPageContent />));
  const panel = screen
    .getByRole('heading', { name: 'Point details' })
    .closest('[data-slot="card"]')!;
  await within(panel as HTMLElement).findByText('83.1°F');
  expect(screen.getByRole('button', { name: 'Clear pin' })).toBeVisible();
  act(() => useLocationStore.getState().selectLocation(popularLocations[1]));
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/map', { scroll: false }));
  expect(screen.queryByRole('button', { name: 'Clear pin' })).toBeNull();
  expect(mocks.flyTo).toHaveBeenCalledWith(
    { lat: popularLocations[1].latitude, lon: popularLocations[1].longitude },
    10,
  );
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  mocks.fail = true;
  view.rerender(providers(<WeatherMapPageContent />));
  expect(screen.getByRole('button', { name: 'Reload map' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Point details' })).toBeVisible();
});

it('requires three tile errors in five seconds, remounts on retry and clears after a recovered tile', () => {
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
  const { result } = renderHook(useMapTiles);
  act(() => {
    result.current.tileError();
    result.current.tileError();
  });
  expect(result.current.failed).toBe(false);
  clock.mockReturnValue(6000);
  act(() => {
    result.current.tileError();
    result.current.tileError();
  });
  expect(result.current.failed).toBe(false);
  act(() => result.current.tileError());
  expect(result.current.failed).toBe(true);
  act(() => result.current.retry());
  expect(result.current.revision).toBe(1);
  act(() => {
    result.current.tileError();
    result.current.tileError();
    result.current.tileError();
  });
  expect(result.current.failed).toBe(true);
  act(() => result.current.tileLoaded());
  expect(result.current.failed).toBe(false);
});
