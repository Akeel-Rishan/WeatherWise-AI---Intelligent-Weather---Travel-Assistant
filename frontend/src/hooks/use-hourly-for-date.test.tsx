import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

import { popularLocations } from '@/config/popular-locations';
import { getHourlyForDate } from '@/lib/api/weather';
import { useSettingsStore } from '@/stores/settings-store';
import { colomboHourly } from '@/test/fixtures/weather/fixtures';
import { ApiError } from '@/types/api';
import type { Location } from '@/types/location';

import { useHourlyForDate } from './use-hourly-for-date';

vi.mock('@/lib/api/weather', () => ({ getHourlyForDate: vi.fn() }));
const get = vi.mocked(getHourlyForDate);
const [colombo, kandy] = popularLocations;
const tomorrow = colomboHourly.date;

function setup(location: Location | null, date: string | null) {
  useSettingsStore.getState().setTemperatureUnit('celsius');
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const result = renderHook(({ location, date }) => useHourlyForDate(location, date), {
    initialProps: { location, date },
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  return { ...result, client };
}

it('waits for a location and date, sends coordinates and units, and keeps data for the same location only', async () => {
  get
    .mockReset()
    .mockResolvedValueOnce(colomboHourly)
    .mockImplementation(() => new Promise(() => undefined));
  const { result, rerender, client } = setup(null, null);
  rerender({ location: null, date: tomorrow });
  rerender({ location: colombo, date: null });
  expect(get).not.toHaveBeenCalled();

  rerender({ location: colombo, date: tomorrow });
  await waitFor(() => expect(result.current.data).toBe(colomboHourly));
  expect(client.getQueryData(['weather', 'hourly', 6.93, 79.86, 'celsius', tomorrow])).toBe(
    colomboHourly,
  );
  expect(get).toHaveBeenLastCalledWith(
    { lat: colombo.latitude, lon: colombo.longitude, unit: 'celsius', date: tomorrow },
    { signal: expect.any(AbortSignal) },
  );

  act(() => useSettingsStore.getState().setTemperatureUnit('fahrenheit'));
  expect(result.current).toMatchObject({ isPlaceholderData: true, data: colomboHourly });
  expect(get).toHaveBeenLastCalledWith(
    expect.objectContaining({ unit: 'fahrenheit', date: tomorrow }),
    { signal: expect.any(AbortSignal) },
  );
  const oldSignal = get.mock.calls.at(-1)?.[1]?.signal;
  rerender({ location: kandy, date: tomorrow });
  expect(result.current.data).toBeUndefined();
  expect(oldSignal?.aborted).toBe(true);
  client.clear();
});

it('preserves the backend validation message without retrying a date outside the window', async () => {
  const message = 'Date must be between 2026-12-19 and 2026-12-25 for this location';
  get.mockReset().mockRejectedValue(new ApiError({ code: 'VALIDATION_ERROR', message }, 400));
  const { result, client } = setup(colombo, '2027-01-01');
  await waitFor(() => expect(result.current.error?.message).toBe(message));
  expect(get).toHaveBeenCalledOnce();
  client.clear();
});
