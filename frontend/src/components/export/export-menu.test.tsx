import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LiveRegion } from '@/components/feedback/live-region';
import { ExplorerResults } from '@/components/history/explorer-results';
import { RecordDetailHeader } from '@/components/history/saved/record-detail-header';
import { RecordRowActions } from '@/components/history/saved/record-row-actions';
import { TooltipProvider } from '@/components/ui/tooltip';
import { saveBlob } from '@/lib/download/download-blob';
import { defaultListParams } from '@/lib/history/list-params';
import { createQueryClient } from '@/lib/query-client';
import { degradedRecord, savedColombo } from '@/test/fixtures/history/fixtures';
import {
  emptyHistory,
  explorerColombo,
  historicalColombo,
} from '@/test/fixtures/historical/fixtures';

import { ExportMenu } from './export-menu';
import { ListExportMenu } from './list-export-menu';

vi.mock('@/lib/download/download-blob', () => ({ saveBlob: vi.fn() }));
vi.mock('@/components/history/historical-readings', () => ({ HistoricalReadings: () => null }));
vi.mock('@/components/history/save-record-button', () => ({ SaveRecordButton: () => null }));

const fetchMock = vi.fn<typeof fetch>();
const save = vi.mocked(saveBlob);
const urlFor = ({ format, layout }: { format: string; layout?: string }) =>
  `/api/test?format=${format}&layout=${layout ?? 'data'}`;

function response(format: 'csv' | 'json' = 'csv') {
  return new Response(format === 'csv' ? 'a,b' : '{}', {
    headers: {
      'Content-Type': format === 'csv' ? 'text/csv' : 'application/json',
      'Content-Disposition': `attachment; filename="received.${format}"`,
    },
  });
}
function providers(node: ReactNode) {
  return (
    <QueryClientProvider client={createQueryClient()}>
      <TooltipProvider>
        <LiveRegion>{node}</LiveRegion>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  save.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('supports keyboard navigation, exposes busy state, and returns focus after an attachment', async () => {
  let complete: (file: Response) => void = () => undefined;
  fetchMock.mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  const success = vi.spyOn(toast, 'success');
  const user = userEvent.setup();
  render(providers(<ExportMenu urlFor={urlFor} />));
  const trigger = screen.getByRole('button', { name: 'Export data' });
  trigger.focus();
  await user.keyboard('{Enter}');
  const menu = await screen.findByRole('menu');
  expect(within(menu).getByText('For spreadsheets and analysis')).toBeVisible();
  expect(within(menu).getByText('Readable report with statistics')).toBeVisible();
  expect(within(menu).getByText('Full structured data')).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(trigger).toHaveFocus());
  await user.keyboard('{Enter}');
  await user.click(screen.getByRole('menuitem', { name: /CSV \(report with summary\)/ }));
  await waitFor(() => expect(trigger).toHaveAttribute('aria-busy', 'true'));
  expect(screen.getByText('Preparing export')).toBeInTheDocument();
  await user.click(trigger);
  expect(fetchMock).toHaveBeenCalledOnce();
  expect(fetchMock.mock.calls[0][0]).toMatch(/format=csv&layout=report/);
  complete(response());
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ size: 3 }), 'received.csv'),
  );
  expect(success).toHaveBeenCalledWith('Downloaded received.csv', { description: '3 B' });
  expect(screen.getByText('Download started')).toBeInTheDocument();
  await waitFor(() => expect(trigger).toHaveFocus());
});

it('retries the same URL after a network error and cancels on unmount', async () => {
  const errorToast = vi.spyOn(toast, 'error');
  fetchMock
    .mockRejectedValueOnce(new TypeError('disconnected'))
    .mockImplementation(() => new Promise(() => undefined));
  const user = userEvent.setup();
  const view = render(providers(<ExportMenu urlFor={urlFor} />));
  await user.click(screen.getByRole('button', { name: 'Export data' }));
  await user.click(screen.getByRole('menuitem', { name: /CSV \(daily data\)/ }));
  await waitFor(() =>
    expect(errorToast).toHaveBeenCalledWith("Can't reach WeatherWise", expect.any(Object)),
  );
  expect(save).not.toHaveBeenCalled();
  const action = errorToast.mock.calls[0][1]?.action;
  if (!action || typeof action !== 'object' || !('onClick' in action))
    throw new Error('Missing Retry action');
  const retry = render(<button onClick={action.onClick}>Retry export</button>);
  await user.click(retry.getByRole('button', { name: 'Retry export' }));
  expect(fetchMock.mock.calls[1][0]).toBe(fetchMock.mock.calls[0][0]);
  const signal = fetchMock.mock.calls[1][1]?.signal;
  view.unmount();
  expect(signal?.aborted).toBe(true);
});

it('renders the count, applies the live filter and disables empty, oversized and offline exports', async () => {
  const user = userEvent.setup();
  const params = { ...defaultListParams, q: '_notes', unit: 'fahrenheit' as const };
  const view = render(providers(<ListExportMenu params={params} count={0} />));
  expect(screen.getByRole('button', { name: 'Export data' })).toBeDisabled();
  view.rerender(providers(<ListExportMenu params={params} count={501} />));
  expect(screen.getByRole('button', { name: 'Export data' })).toBeDisabled();
  expect(
    screen.getByLabelText('Too many records (501). Narrow your filters (max 500).'),
  ).toBeInTheDocument();
  view.rerender(providers(<ListExportMenu params={params} count={12} />));
  fetchMock.mockResolvedValue(response('json'));
  await user.click(screen.getByRole('button', { name: 'Export data' }));
  expect(screen.getByText('Export 12 matching records')).toBeVisible();
  await user.click(screen.getByRole('menuitem', { name: 'JSON' }));
  await waitFor(() =>
    expect(fetchMock.mock.calls[0][0]).toMatch(
      /history\/export\?q=_notes&unit=fahrenheit&format=json/,
    ),
  );
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  act(() => window.dispatchEvent(new Event('offline')));
  expect(screen.getByRole('button', { name: 'Export data' })).toBeDisabled();
});

it('uses the Explorer response unit and hides the action on empty results', async () => {
  const user = userEvent.setup();
  const location = explorerColombo.location;
  const result = {
    ...historicalColombo,
    unit: 'fahrenheit' as const,
    units: { ...historicalColombo.units, temperature: '°F' as const },
  };
  const view = render(
    providers(<ExplorerResults result={result} location={location} exportDisabled />),
  );
  expect(screen.getByRole('button', { name: 'Export data' })).toBeDisabled();
  expect(screen.getByLabelText('Waiting for updated data')).toBeInTheDocument();
  view.rerender(providers(<ExplorerResults result={result} location={location} />));
  fetchMock.mockResolvedValue(response('json'));
  await user.click(screen.getByRole('button', { name: 'Export data' }));
  await user.click(screen.getByRole('menuitem', { name: /JSON.*Full structured data/ }));
  expect(fetchMock.mock.calls[0][0]).toMatch(
    /weather\/historical\/export\?.*unit=fahrenheit.*format=json/,
  );
  view.rerender(providers(<ExplorerResults result={emptyHistory} location={location} />));
  expect(screen.queryByRole('button', { name: 'Export data' })).toBeNull();
});

it('uses database URLs from the detail and row menus, and blocks known degraded details', async () => {
  const user = userEvent.setup();
  const view = render(providers(<RecordDetailHeader record={degradedRecord} />));
  expect(screen.getByRole('button', { name: 'Export data' })).toBeDisabled();
  expect(screen.getByLabelText('Refresh the record to enable export')).toBeInTheDocument();
  view.rerender(providers(<RecordDetailHeader record={savedColombo} />));
  fetchMock.mockResolvedValueOnce(response()).mockResolvedValueOnce(response('json'));
  await user.click(screen.getByRole('button', { name: 'Export data' }));
  await user.click(screen.getByRole('menuitem', { name: /CSV \(daily data\)/ }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  view.rerender(providers(<RecordRowActions record={savedColombo} onDialog={vi.fn()} />));
  await user.click(screen.getByRole('button', { name: 'Actions for Colombo' }));
  await user.click(screen.getByRole('menuitem', { name: 'Export JSON' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
    expect.stringContaining(`/api/history/${savedColombo.id}/export?format=csv&layout=data`),
    expect.stringContaining(`/api/history/${savedColombo.id}/export?format=json`),
  ]);
});
