import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

import { reverseGeocode } from '@/lib/api/locations';
import { getWeatherOverview } from '@/lib/api/weather';
import { createQueryClient } from '@/lib/query-client';
import { weatherKeys } from '@/lib/query-keys';
import { useSettingsStore } from '@/stores/settings-store';
import { colomboFahrenheit } from '@/test/fixtures/weather/fixtures';
import { ApiError } from '@/types/api';

import { useMapPoint } from './use-map-point';

vi.mock('@/lib/api/locations', () => ({ reverseGeocode: vi.fn() }));
vi.mock('@/lib/api/weather', () => ({ getWeatherOverview: vi.fn() }));
const weather = vi.mocked(getWeatherOverview);
const reverse = vi.mocked(reverseGeocode);
const client = createQueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const colombo = { lat: 6.9271, lon: 79.8612 };

beforeEach(() => {
  client.clear();
  weather.mockReset();
  reverse.mockReset();
  useSettingsStore.getState().setTemperatureUnit('fahrenheit');
});

it('starts weather and reverse in parallel and retains weather on silent geocoder failure', async () => {
  reverse.mockRejectedValue(new Error('Geocoder unavailable'));
  weather.mockResolvedValue(colomboFahrenheit);
  const { result } = renderHook(() => useMapPoint(colombo), { wrapper });
  expect(weather).toHaveBeenCalledOnce();
  expect(reverse).toHaveBeenCalledOnce();
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.reverse.isError).toBe(true);
  expect(result.current.location?.name).toBe('Dropped pin');
  expect(result.current.weather.data?.meta.units.temperature).toBe('°F');
  expect(client.getQueryData(weatherKeys.overview(6.93, 79.86, 'fahrenheit', 5, 24))).toEqual(
    colomboFahrenheit,
  );
});

it('aborts both requests when the pin moves to a different cell', () => {
  weather.mockImplementation(() => new Promise(() => undefined));
  reverse.mockImplementation(() => new Promise(() => undefined));
  const { rerender } = renderHook(({ point }) => useMapPoint(point), {
    initialProps: { point: colombo },
    wrapper,
  });
  const signal = weather.mock.calls[0][1]?.signal;
  const lookup = reverse.mock.calls[0][2]?.signal;
  rerender({ point: { lat: 7.3, lon: 80.63 } });
  expect(signal?.aborted).toBe(true);
  expect(lookup?.aborted).toBe(true);
  expect(weather).toHaveBeenCalledTimes(2);
  expect(reverse).toHaveBeenCalledTimes(2);
});

it('does not retry a 429 weather response', async () => {
  weather.mockRejectedValue(
    new ApiError({ code: 'RATE_LIMITED', message: 'Too many requests' }, 429),
  );
  reverse.mockResolvedValue({
    location: { ...buildFallback(), latitude: colombo.lat, longitude: colombo.lon },
    cached: false,
  });
  const { result } = renderHook(() => useMapPoint(colombo), { wrapper });
  await waitFor(() => expect(result.current.status).toBe('error'));
  expect(weather).toHaveBeenCalledOnce();
});

function buildFallback() {
  return {
    id: 'coordinate',
    name: 'Unnamed location',
    displayName: '6.9271°N, 79.8612°E',
    admin1: null,
    admin2: null,
    country: null,
    countryCode: null,
    timezone: null,
    elevation: null,
    population: null,
    source: 'coordinates' as const,
  };
}
