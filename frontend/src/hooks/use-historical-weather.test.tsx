import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

import { getHistoricalWeather } from '@/lib/api/historical';
import type { ExplorerSearch } from '@/lib/historical/search-params';
import { createQueryClient } from '@/lib/query-client';
import { historicalKeys } from '@/lib/query-keys';
import { useSettingsStore } from '@/stores/settings-store';
import { explorerColombo, historicalColombo } from '@/test/fixtures/historical/fixtures';
import { ApiError } from '@/types/api';

import { useHistoricalWeather } from './use-historical-weather';

vi.mock('@/lib/api/historical', () => ({ getHistoricalWeather: vi.fn() }));
const get = vi.mocked(getHistoricalWeather);
const client = createQueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(async () => {
  client.clear();
  get.mockReset();
  useSettingsStore.getState().setTemperatureUnit('celsius');
  await useSettingsStore.persist.rehydrate();
});

it('starts only after submission, rounds its query key and provides placeholder readings only for the same query in a different unit', async () => {
  const search = {
    ...explorerColombo,
    location: { ...explorerColombo.location, latitude: 6.927141 },
  };
  get
    .mockResolvedValueOnce(historicalColombo)
    .mockImplementation(() => new Promise(() => undefined));
  const { result, rerender } = renderHook(({ submitted }) => useHistoricalWeather(submitted), {
    initialProps: { submitted: null as ExplorerSearch | null },
    wrapper,
  });
  expect(get).not.toHaveBeenCalled();
  rerender({ submitted: search });
  await waitFor(() => expect(result.current.data).toEqual(historicalColombo));
  expect(
    client.getQueryData(
      historicalKeys.result(6.9271, 79.8612, '2026-12-01', '2026-12-10', 'celsius'),
    ),
  ).toEqual(historicalColombo);
  act(() => useSettingsStore.getState().setTemperatureUnit('fahrenheit'));
  expect(result.current.isPlaceholderData).toBe(true);
  const signal = get.mock.calls.at(-1)?.[1]?.signal;
  rerender({ submitted: { ...search, location: { ...search.location, latitude: 7 } } });
  expect(result.current.data).toBeUndefined();
  expect(signal?.aborted).toBe(true);
});

it.each([400, 429])('never automatically retries HTTP %d', async (status) => {
  get.mockRejectedValue(
    new ApiError(
      { code: status === 429 ? 'RATE_LIMITED' : 'VALIDATION_ERROR', message: 'Rejected' },
      status,
    ),
  );
  const { result } = renderHook(() => useHistoricalWeather(explorerColombo), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(get).toHaveBeenCalledOnce();
});
