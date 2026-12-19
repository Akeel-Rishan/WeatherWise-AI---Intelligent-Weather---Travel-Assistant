import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSyncExternalStore, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

import { LiveRegion } from '@/components/feedback/live-region';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  deleteSavedRecord,
  getSavedRecord,
  listSavedRecords,
  refreshSavedRecord,
  updateSavedRecord,
} from '@/lib/api/history';
import { createQueryClient } from '@/lib/query-client';
import { historyKeys } from '@/lib/query-keys';
import { useHistoryUiStore } from '@/stores/history-ui-store';
import { degradedRecord, savedColombo, savedPages } from '@/test/fixtures/history/fixtures';
import { ApiError } from '@/types/api';

import { RecordDetailPage } from './record-detail-page';
import { SavedRecordsPage } from './saved-records-page';

const navigation = vi.hoisted(() => {
  let search = '';
  const listeners = new Set<() => void>();
  const set = (value: string) => {
    search = new URL(value, 'http://localhost').search;
    listeners.forEach((fn) => fn());
  };
  return {
    get: () => search,
    set,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    router: { replace: vi.fn(set), push: vi.fn(set) },
  };
});
vi.mock('next/navigation', () => ({
  usePathname: () => '/history/saved',
  useRouter: () => navigation.router,
  useSearchParams: () =>
    new URLSearchParams(useSyncExternalStore(navigation.subscribe, navigation.get)),
}));
vi.mock('@/lib/api/history', () => ({
  listSavedRecords: vi.fn(),
  getSavedRecord: vi.fn(),
  updateSavedRecord: vi.fn(),
  deleteSavedRecord: vi.fn(),
  refreshSavedRecord: vi.fn(),
}));
vi.mock('../historical-charts', () => ({ HistoricalCharts: () => <div>Historical charts</div> }));

const list = vi.mocked(listSavedRecords);
const get = vi.mocked(getSavedRecord);
const update = vi.mocked(updateSavedRecord);
const remove = vi.mocked(deleteSavedRecord);
const refresh = vi.mocked(refreshSavedRecord);
const client = createQueryClient();

function viewport(desktop: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: desktop && query.includes('min-width'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function renderPage(component: ReactNode) {
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <LiveRegion>{component}</LiveRegion>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  viewport(true);
  navigation.set('/history/saved');
  sessionStorage.clear();
  client.clear();
  vi.clearAllMocks();
  [list, get, update, remove, refresh].forEach((mock) => mock.mockReset());
  useHistoryUiStore.setState({ savedSignatures: {} });
  list.mockImplementation(async ({ page }) => savedPages[page - 1]);
  get.mockResolvedValue(savedColombo);
});
afterEach(() => vi.unstubAllGlobals());

it('renders mixed units and real links, keeps rows on page change, focuses the settled heading, and sorts via the URL', async () => {
  const user = userEvent.setup();
  renderPage(<SavedRecordsPage />);
  const table = await screen.findByRole('table', { name: 'Saved weather records' });
  expect(table).toHaveTextContent('°C');
  expect(table).toHaveTextContent('°F');
  expect(table).not.toHaveTextContent(/NaN|undefined/);
  expect(within(table).getAllByRole('link', { name: /^View / })[0]).toHaveAttribute(
    'href',
    `/history/saved/${savedPages[0].items[0].id}`,
  );
  expect(screen.getByText('Showing 1–10 of 25')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Next page' }));
  await screen.findByText('Showing 11–20 of 25');
  expect(navigation.router.push).toHaveBeenCalledWith('/history/saved?page=2', { scroll: false });
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Saved records' })).toHaveFocus());
  await user.click(screen.getByRole('button', { name: 'Location' }));
  await waitFor(() =>
    expect(screen.getByRole('columnheader', { name: 'Location' })).toHaveAttribute(
      'aria-sort',
      'descending',
    ),
  );
  expect(navigation.router.replace).toHaveBeenCalledWith('/history/saved?sortBy=locationName', {
    scroll: false,
  });
});

it('uses cards on mobile and applies, removes, and clears URL filters in the bottom sheet', async () => {
  viewport(false);
  const user = userEvent.setup();
  list.mockImplementation(async ({ unit }) =>
    unit
      ? {
          items: [],
          pagination: { ...savedPages[0].pagination, totalItems: 0, totalPages: 0, hasNext: false },
        }
      : savedPages[0],
  );
  renderPage(<SavedRecordsPage />);
  expect(await screen.findByRole('list', { name: 'Saved weather records' })).toBeVisible();
  expect(screen.queryByRole('table')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  const sheet = screen.getByRole('dialog', { name: 'Filter saved records' });
  await user.selectOptions(within(sheet).getByLabelText('Temperature unit'), 'fahrenheit');
  await user.click(within(sheet).getByRole('button', { name: 'Apply filters' }));
  expect(
    await screen.findByRole('heading', { name: 'No records match your filters' }),
  ).toBeVisible();
  expect(screen.getByRole('list', { name: 'Active filters' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByRole('list', { name: 'Saved weather records' })).toBeVisible();
});

it('opens edit from the detail page, sends only changed fields, and updates the saved signature', async () => {
  const user = userEvent.setup();
  useHistoryUiStore.getState().markSaved('before-edit', savedColombo.id);
  update.mockResolvedValue({ ...savedColombo, notes: 'Travel notes' });
  renderPage(<RecordDetailPage id={savedColombo.id} />);
  expect(await screen.findByRole('heading', { name: 'Colombo' })).toBeVisible();
  expect(screen.getByRole('article', { name: 'Average temperature' })).toHaveTextContent('27.1');
  expect(screen.queryByRole('button', { name: 'Save to history' })).toBeNull();
  const edit = screen.getByRole('button', { name: 'Edit notes' });
  await user.click(edit);
  const dialog = screen.getByRole('dialog', { name: 'Edit saved record' });
  const notes = within(dialog).getByLabelText('Notes (optional)');
  await waitFor(() => expect(notes).toHaveFocus());
  expect(within(dialog).getByRole('button', { name: 'Save changes' })).toBeDisabled();
  fireEvent.change(notes, { target: { value: '  Travel notes  ' } });
  expect(within(dialog).queryByText(/fetches the weather data again/)).toBeNull();
  await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Travel notes')).toBeVisible();
  expect(update).toHaveBeenCalledExactlyOnceWith(savedColombo.id, { notes: 'Travel notes' });
  await waitFor(() => expect(edit).toHaveFocus());
  expect(useHistoryUiStore.getState().isSaved('before-edit')).toBe(false);
  expect(client.getQueryData(historyKeys.detail(savedColombo.id))).toMatchObject({
    notes: 'Travel notes',
  });
});

it('handles collision, field validation and provider errors, and confirms discarding edits', async () => {
  const user = userEvent.setup();
  const otherId = savedPages[0].items[0].id;
  update
    .mockRejectedValueOnce(
      new ApiError(
        { code: 'CONFLICT', message: 'Already exists', details: { existingId: otherId } },
        409,
      ),
    )
    .mockRejectedValueOnce(
      new ApiError(
        {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request',
          details: [{ path: 'endDate', message: 'The API rejected this end date' }],
        },
        400,
      ),
    )
    .mockRejectedValueOnce(new ApiError({ code: 'UPSTREAM_ERROR', message: 'Unavailable' }, 502));
  renderPage(<RecordDetailPage id={savedColombo.id} />);
  await user.click(await screen.findByRole('button', { name: 'Edit' }));
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByLabelText('°F'));
  expect(within(dialog).getByText(/fetches the weather data again/)).toBeVisible();
  const save = within(dialog).getByRole('button', { name: 'Save changes' });
  await user.click(save);
  expect(await within(dialog).findByRole('link', { name: 'View existing record' })).toHaveAttribute(
    'href',
    `/history/saved/${otherId}`,
  );
  await user.click(save);
  const message = await within(dialog).findByText('The API rejected this end date');
  expect(message).toBeVisible();
  expect(within(dialog).getByLabelText('End date')).toHaveFocus();
  await user.click(save);
  expect(
    await within(dialog).findByText(
      "Weather data couldn't be fetched. Your record was not changed.",
    ),
  ).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Retry' })).toBeVisible();
  expect(client.getQueryData(historyKeys.detail(savedColombo.id))).toEqual(savedColombo);
  await user.keyboard('{Escape}');
  expect(within(dialog).getByRole('group', { name: 'Discard changes?' })).toBeVisible();
  await user.click(within(dialog).getByRole('button', { name: 'Discard changes' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(update).toHaveBeenCalledTimes(3);
});

it('repairs a degraded record and handles an already deleted record with the preserved back link', async () => {
  const user = userEvent.setup();
  sessionStorage.setItem('weatherwise-saved-records-list', 'page=2&q=Colombo');
  get.mockResolvedValueOnce(degradedRecord);
  refresh.mockResolvedValueOnce(savedColombo);
  remove
    .mockRejectedValueOnce(new ApiError({ code: 'NETWORK_ERROR', message: 'Disconnected' }))
    .mockRejectedValueOnce(
      new ApiError({ code: 'NOT_FOUND', message: 'Saved record not found' }, 404),
    );
  useHistoryUiStore.getState().markSaved('saved', savedColombo.id);
  renderPage(<RecordDetailPage id={savedColombo.id} />);
  expect(await screen.findByText(/stored weather data couldn’t be read/)).toBeVisible();
  expect(screen.queryByText('Historical charts')).toBeNull();
  await user.click(screen.getAllByRole('button', { name: 'Refresh data' }).at(-1)!);
  expect(await screen.findByText('Historical charts')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  const dialog = screen.getByRole('alertdialog');
  expect(within(dialog).getByText('Colombo · 1 – 10 Dec 2026 · °C')).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
  await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
  expect(await within(dialog).findByText("Can't reach WeatherWise")).toBeVisible();
  expect(remove).toHaveBeenCalledOnce();
  await user.click(within(dialog).getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(navigation.router.replace).toHaveBeenCalledWith('/history/saved?page=2&q=Colombo'),
  );
  expect(useHistoryUiStore.getState().isSaved('saved')).toBe(false);
});

it('shows a not-found state for malformed IDs without an API request', () => {
  renderPage(<RecordDetailPage id="not-an-id" />);
  expect(screen.getByRole('heading', { name: 'Saved record not found' })).toBeVisible();
  expect(get).not.toHaveBeenCalled();
});

it('locks a pending edit to one request and keeps the stored values until it completes', async () => {
  const user = userEvent.setup();
  let finish: (result: typeof savedColombo) => void = () => undefined;
  update.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  renderPage(<RecordDetailPage id={savedColombo.id} />);
  await user.click(await screen.findByRole('button', { name: 'Edit' }));
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByLabelText('°F'));
  const save = within(dialog).getByRole('button', { name: 'Save changes' });
  await user.dblClick(save);
  expect(await within(dialog).findByText('Fetching weather data…')).toBeVisible();
  expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
  await user.keyboard('{Escape}');
  expect(dialog).toBeVisible();
  expect(update).toHaveBeenCalledExactlyOnceWith(savedColombo.id, { unit: 'fahrenheit' });
  expect(client.getQueryData(historyKeys.detail(savedColombo.id))).toEqual(savedColombo);
  finish({
    ...savedColombo,
    unit: 'fahrenheit',
    units: { ...savedColombo.units, temperature: '°F' },
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('moves back a page after the only record on the final page is deleted', async () => {
  navigation.set('/history/saved?page=3');
  let removed = false;
  const last = savedPages[2].items[0];
  list.mockImplementation(async ({ page }) => {
    if (page === 3) {
      return {
        items: removed ? [] : [last],
        pagination: {
          ...savedPages[2].pagination,
          totalPages: removed ? 2 : 3,
          totalItems: removed ? 20 : 21,
        },
      };
    }
    return {
      ...savedPages[1],
      pagination: { ...savedPages[1].pagination, totalPages: 2, totalItems: 20, hasNext: false },
    };
  });
  remove.mockImplementationOnce(async () => {
    removed = true;
    return { id: last.id, deleted: true };
  });
  const user = userEvent.setup();
  renderPage(<SavedRecordsPage />);
  const actions = await screen.findByRole('button', { name: `Actions for ${last.location.name}` });
  actions.focus();
  await user.keyboard('{Enter}');
  expect(await screen.findByRole('menuitem', { name: 'View' })).toBeVisible();
  await user.keyboard('{End}{Enter}');
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
  await screen.findByText('Showing 11–20 of 20');
  expect(navigation.router.replace).toHaveBeenCalledWith('/history/saved?page=2', {
    scroll: false,
  });
  expect(remove).toHaveBeenCalledExactlyOnceWith(last.id);
});

it('announces an unchanged weather timestamp without altering the saved detail', async () => {
  const user = userEvent.setup();
  const info = vi.spyOn(toast, 'info');
  refresh.mockResolvedValueOnce(savedColombo);
  renderPage(<RecordDetailPage id={savedColombo.id} />);
  await user.click(await screen.findByRole('button', { name: 'Refresh data' }));
  await waitFor(() => expect(info).toHaveBeenCalledWith('Already up to date'));
  expect(client.getQueryData(historyKeys.detail(savedColombo.id))).toEqual(savedColombo);
  info.mockRestore();
});
