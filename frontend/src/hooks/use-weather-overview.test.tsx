import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { popularLocations } from '@/config/popular-locations';
import { getWeatherOverview } from '@/lib/api/weather';
import { weatherKeys } from '@/lib/query-keys';
import { shouldRetryQuery } from '@/lib/query-client';
import { useSettingsStore } from '@/stores/settings-store';
import { colomboFahrenheit, colomboWeather } from '@/test/fixtures/weather/fixtures';
import { ApiError } from '@/types/api';

import {
  WEATHER_OVERVIEW_DAYS,
  WEATHER_OVERVIEW_HOURS,
  useWeatherOverview,
} from './use-weather-overview';

vi.mock('@/lib/api/weather', () => ({ getWeatherOverview: vi.fn() }));
const getOverview = vi.mocked(getWeatherOverview);
let client: QueryClient;
const [colombo, kandy] = popularLocations;

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useSettingsStore.getState().setTemperatureUnit('celsius');
  getOverview.mockReset();
  client = new QueryClient({
    defaultOptions: { queries: { retry: shouldRetryQuery, retryDelay: 0, gcTime: Infinity } },
  });
});
afterEach(() => client.clear());

it('stays disabled without a location and creates one cache key per rounded cell and unit', async () => {
  getOverview.mockResolvedValue(colomboWeather);
  const { result, rerender } = renderHook(({ location }) => useWeatherOverview(location), {
    initialProps: { location: null as typeof colombo | null },
    wrapper: Wrapper,
  });
  expect(result.current.isFetching).toBe(false);
  expect(getOverview).not.toHaveBeenCalled();
  rerender({ location: colombo });
  await waitFor(() => expect(result.current.data).toBe(colomboWeather));
  expect(getOverview).toHaveBeenCalledWith(
    {
      lat: 6.9271,
      lon: 79.8612,
      unit: 'celsius',
      days: WEATHER_OVERVIEW_DAYS,
      hours: WEATHER_OVERVIEW_HOURS,
    },
    { signal: expect.any(AbortSignal) },
  );
  expect(client.getQueryData(weatherKeys.overview(6.93, 79.86, 'celsius', 5, 24))).toBe(
    colomboWeather,
  );
  rerender({ location: { ...colombo, latitude: 6.9269 } });
  expect(getOverview).toHaveBeenCalledOnce();
});

it('refetches with Fahrenheit and retains the previous reading during the request', async () => {
  let complete: (value: typeof colomboFahrenheit) => void = () => undefined;
  getOverview.mockResolvedValueOnce(colomboWeather).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  const { result } = renderHook(() => useWeatherOverview(colombo), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.data).toBe(colomboWeather));
  act(() => useSettingsStore.getState().setTemperatureUnit('fahrenheit'));
  expect(result.current).toMatchObject({
    data: colomboWeather,
    isPlaceholderData: true,
    isFetching: true,
  });
  expect(getOverview).toHaveBeenLastCalledWith(expect.objectContaining({ unit: 'fahrenheit' }), {
    signal: expect.any(AbortSignal),
  });
  await act(async () => complete(colomboFahrenheit));
  await waitFor(() =>
    expect(result.current).toMatchObject({ data: colomboFahrenheit, isPlaceholderData: false }),
  );
});

it('aborts the request for an old location and does not retry a validation failure', async () => {
  getOverview.mockImplementationOnce(() => new Promise(() => undefined));
  getOverview.mockRejectedValueOnce(
    new ApiError({ code: 'VALIDATION_ERROR', message: 'Invalid location' }, 400),
  );
  const { result, rerender } = renderHook(({ location }) => useWeatherOverview(location), {
    initialProps: { location: colombo },
    wrapper: Wrapper,
  });
  const signal = getOverview.mock.calls[0][1]?.signal;
  expect(signal?.aborted).toBe(false);
  rerender({ location: kandy });
  expect(signal?.aborted).toBe(true);
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(getOverview).toHaveBeenCalledTimes(2);
});

it('retries network failures twice and leaves a failed key unpopulated', async () => {
  getOverview
    .mockResolvedValueOnce(colomboWeather)
    .mockRejectedValue(new ApiError({ code: 'NETWORK_ERROR', message: 'Offline' }));
  const { result } = renderHook(() => useWeatherOverview(colombo), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.data).toBe(colomboWeather));
  act(() => useSettingsStore.getState().setTemperatureUnit('fahrenheit'));
  await waitFor(() => expect(result.current).toMatchObject({ data: undefined, isError: true }));
  expect(getOverview).toHaveBeenCalledTimes(4);
});
