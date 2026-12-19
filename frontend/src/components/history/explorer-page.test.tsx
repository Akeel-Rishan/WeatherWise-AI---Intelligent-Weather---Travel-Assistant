import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LiveRegion } from '@/components/feedback/live-region';
import { TooltipProvider } from '@/components/ui/tooltip';
import { getHistoricalWeather } from '@/lib/api/historical';
import { createSavedRecord } from '@/lib/api/history';
import { buildExplorerParams } from '@/lib/historical/search-params';
import { createQueryClient } from '@/lib/query-client';
import { historyKeys } from '@/lib/query-keys';
import { useHistoryUiStore } from '@/stores/history-ui-store';
import { useLocationStore } from '@/stores/location-store';
import { useSettingsStore } from '@/stores/settings-store';
import {
  emptyHistory,
  explorerColombo,
  fahrenheitHistory,
  historicalColombo,
  savedHistory,
} from '@/test/fixtures/historical/fixtures';
import { ApiError } from '@/types/api';
import type { HistoricalWeatherResult } from '@/types/historical';
import type { SavedRecordDetail } from '@/types/history';

import { ExplorerPage } from './explorer-page';

const navigation = vi.hoisted(() => {
  let value = '';
  const listeners = new Set<() => void>();
  const set = (search: string) => {
    value = search;
    listeners.forEach((listener) => listener());
  };
  const replace = vi.fn((url: string) => set(new URL(url, 'http://localhost').search.slice(1)));
  return {
    set,
    replace,
    push: vi.fn(),
    get: () => value,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
});
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    usePathname: () => '/history',
    useRouter: () => navigation,
    useSearchParams: () =>
      new URLSearchParams(
        useSyncExternalStore(navigation.subscribe, navigation.get, navigation.get),
      ),
  };
});
vi.mock('next/dynamic', () => ({ default: () => () => <div data-testid="plot" /> }));
vi.mock('@/lib/api/historical', () => ({ getHistoricalWeather: vi.fn() }));
vi.mock('@/lib/api/history', () => ({ createSavedRecord: vi.fn() }));

const getHistory = vi.mocked(getHistoricalWeather);
const save = vi.mocked(createSavedRecord);
const location = explorerColombo.location;
const params = buildExplorerParams(explorerColombo).toString();
const client = createQueryClient();

function renderPage() {
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <LiveRegion>
          <ExplorerPage />
        </LiveRegion>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}
function held<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(async () => {
  navigation.set('');
  navigation.replace.mockClear();
  client.clear();
  useLocationStore.setState({ selectedLocation: location, recentLocations: [] });
  useSettingsStore.getState().setTemperatureUnit('celsius');
  useHistoryUiStore.setState({ savedSignatures: {} });
  await useLocationStore.persist.rehydrate();
  await useSettingsStore.persist.rehydrate();
  getHistory.mockReset().mockResolvedValue(historicalColombo);
  save.mockReset().mockResolvedValue(savedHistory);
});
afterEach(() => {
  client.clear();
  vi.restoreAllMocks();
});

it('prefills idle, submits once through replace, shows a delayed skeleton and saves a record', async () => {
  const user = userEvent.setup();
  const response = held<HistoricalWeatherResult>();
  const saving = held<SavedRecordDetail>();
  const success = vi.spyOn(toast, 'success');
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  getHistory.mockReturnValueOnce(response.promise);
  save.mockReturnValueOnce(saving.promise);
  renderPage();

  expect(screen.getByRole('heading', { name: 'Explore past weather' })).toBeVisible();
  expect(screen.getByText(/7 days selected/)).toBeVisible();
  expect(getHistory).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Last 30 days' }));
  expect(navigation.replace).toHaveBeenCalledOnce();
  expect(navigation.replace).toHaveBeenCalledWith(
    expect.stringMatching(/name=Colombo.+start=.+end=/),
    { scroll: false },
  );
  expect(getHistory).toHaveBeenCalledOnce();
  const skeleton = await screen.findByLabelText('Loading weather history');
  await waitFor(() => expect(skeleton).toBeVisible());
  await act(async () => response.resolve(historicalColombo));
  expect(
    await screen.findByText('Weather history loaded for Colombo, 10 days'),
  ).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Save to history' }));
  const dialog = await screen.findByRole('dialog', { name: 'Save to weather history' });
  expect(dialog).toHaveTextContent('1 Dec – 10 Dec 2026 · 10 days · °C');
  await user.type(within(dialog).getByLabelText('Notes (optional)'), '  Planning notes  ');
  await user.click(within(dialog).getByRole('button', { name: 'Save record' }));
  const pending = await within(dialog).findByRole('button', { name: 'Saving…' });
  expect(pending).toBeDisabled();
  expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
  await user.keyboard('{Escape}');
  expect(dialog).toBeVisible();
  expect(save).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      unit: 'celsius',
      notes: 'Planning notes',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      location: expect.objectContaining({ latitude: 6.9271, longitude: 79.8612 }),
    }),
  );
  await act(async () => saving.resolve(savedHistory));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Saved' })).toBeDisabled();
  expect(success).toHaveBeenCalledWith(
    'Saved to history',
    expect.objectContaining({ action: expect.objectContaining({ label: 'View saved records' }) }),
  );
  expect(invalidate).toHaveBeenCalledWith({ queryKey: historyKeys.all });
  await waitFor(() =>
    expect(screen.getByRole('link', { name: 'View saved records' })).toHaveFocus(),
  );
});

it('auto-runs a shared URL, holds response units while switching and follows external URL changes', async () => {
  navigation.set(params);
  const next = held<HistoricalWeatherResult>();
  getHistory.mockResolvedValueOnce(historicalColombo).mockReturnValueOnce(next.promise);
  renderPage();
  const stats = await screen.findByRole('region', { name: 'Historical weather statistics' });
  expect(stats).toHaveTextContent('°C');
  expect(getHistory).toHaveBeenCalledOnce();
  expect(navigation.replace).not.toHaveBeenCalled();
  act(() => useSettingsStore.getState().setTemperatureUnit('fahrenheit'));
  expect(stats).not.toHaveTextContent('°F');
  expect(screen.queryByLabelText('Loading weather history')).toBeNull();
  expect(screen.getByRole('button', { name: 'Save to history' })).toBeDisabled();
  await act(async () => next.resolve(fahrenheitHistory));
  await waitFor(() => expect(stats).toHaveTextContent('92.1°F'));
  expect(navigation.replace).not.toHaveBeenCalled();
  act(() => navigation.set('lat=999&start=abc'));
  expect(await screen.findByRole('heading', { name: 'Explore past weather' })).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Historical weather results' })).toBeNull();
});

it('shows field-level server validation without a duplicate error card', async () => {
  navigation.set(params);
  const message =
    "End date must be on or before 2026-12-08 (yesterday in this location's local time)";
  getHistory.mockRejectedValueOnce(
    new ApiError(
      {
        code: 'VALIDATION_ERROR',
        message,
        details: [{ path: 'endDate', message, source: 'query' }],
      },
      400,
    ),
  );
  renderPage();
  await waitFor(() =>
    expect(screen.getByLabelText('End date')).toHaveAccessibleDescription(message),
  );
  expect(screen.queryByRole('heading', { name: "That request couldn't be completed" })).toBeNull();
  expect(getHistory).toHaveBeenCalledOnce();
});

it('leaves an all-null result unsavable', async () => {
  navigation.set(params);
  getHistory.mockResolvedValueOnce(emptyHistory);
  renderPage();
  expect(
    await screen.findByRole('heading', { name: 'No weather data is available for this period' }),
  ).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Save to history' })).toBeNull();
  expect(screen.queryByRole('table')).toBeNull();
});

it('keeps the save dialog open on a network failure and recognizes the duplicate on retry', async () => {
  navigation.set(params);
  const user = userEvent.setup();
  const info = vi.spyOn(toast, 'info');
  save
    .mockRejectedValueOnce(new ApiError({ code: 'NETWORK_ERROR', message: 'Disconnected' }))
    .mockRejectedValueOnce(
      new ApiError(
        { code: 'CONFLICT', message: 'Already saved', details: { existingId: savedHistory.id } },
        409,
      ),
    );
  renderPage();
  const trigger = await screen.findByRole('button', { name: 'Save to history' });
  await user.click(trigger);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(trigger).toHaveFocus());
  await user.click(trigger);
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText('Notes (optional)'), '   ');
  await user.click(within(dialog).getByRole('button', { name: 'Save record' }));
  expect(
    await within(dialog).findByRole('heading', { name: "Can't reach WeatherWise" }),
  ).toBeVisible();
  expect(save).toHaveBeenCalledOnce();
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ notes: null }));
  await user.click(within(dialog).getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('button', { name: 'Saved' })).toBeDisabled();
  expect(info).toHaveBeenCalledWith(expect.stringMatching(/^Already saved/), expect.any(Object));
});

it('shows the record cap without treating the request as a successful save', async () => {
  navigation.set(params);
  const user = userEvent.setup();
  const error = vi.spyOn(toast, 'error');
  save.mockRejectedValueOnce(
    new ApiError(
      {
        code: 'CONFLICT',
        message: 'Saved record limit reached (500). Delete some records to continue.',
      },
      409,
    ),
  );
  renderPage();
  await user.click(await screen.findByRole('button', { name: 'Save to history' }));
  await user.click(screen.getByRole('button', { name: 'Save record' }));
  await waitFor(() =>
    expect(error).toHaveBeenCalledWith(expect.stringMatching(/^Saved record limit reached/)),
  );
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(useHistoryUiStore.getState().savedSignatures).toEqual({});
});

it('shows the historical provider message inside the save dialog', async () => {
  navigation.set(params);
  const user = userEvent.setup();
  const message = 'Fresh historical weather is temporarily unavailable.';
  save.mockRejectedValueOnce(new ApiError({ code: 'UPSTREAM_ERROR', message }, 502));
  renderPage();
  await user.click(await screen.findByRole('button', { name: 'Save to history' }));
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'Save record' }));
  expect(await within(dialog).findByText(message)).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Retry' })).toBeVisible();
  expect(save).toHaveBeenCalledOnce();
});
