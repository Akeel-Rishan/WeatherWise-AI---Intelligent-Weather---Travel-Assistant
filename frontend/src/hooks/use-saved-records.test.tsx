import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

import { getSavedRecord, listSavedRecords } from '@/lib/api/history';
import { defaultListParams } from '@/lib/history/list-params';
import { createQueryClient } from '@/lib/query-client';
import { historyKeys } from '@/lib/query-keys';
import { savedColombo, savedPages } from '@/test/fixtures/history/fixtures';
import { ApiError } from '@/types/api';

import { useSavedRecord } from './use-saved-record';
import { useSavedRecords } from './use-saved-records';

vi.mock('@/lib/api/history', () => ({ listSavedRecords: vi.fn(), getSavedRecord: vi.fn() }));
const list = vi.mocked(listSavedRecords);
const get = vi.mocked(getSavedRecord);
const client = createQueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  client.clear();
  list.mockReset();
  get.mockReset();
});

it('keeps the prior page while fetching, passes a signal, and exposes a correction for an out-of-range page', async () => {
  list
    .mockResolvedValueOnce(savedPages[0])
    .mockResolvedValueOnce({ items: [], pagination: { ...savedPages[2].pagination, page: 99 } });
  const { result, rerender } = renderHook(
    ({ page }) => useSavedRecords({ ...defaultListParams, page }),
    { wrapper, initialProps: { page: 1 } },
  );
  await waitFor(() => expect(result.current.data).toEqual(savedPages[0]));
  rerender({ page: 99 });
  expect(result.current.isPlaceholderData).toBe(true);
  expect(result.current.visibleData?.items).toHaveLength(10);
  await waitFor(() => expect(result.current.redirectToPage).toBe(3));
  expect(list.mock.calls[1][1]?.signal).toBeInstanceOf(AbortSignal);
});

it.each([400, 429])('does not retry list errors with HTTP %d', async (status) => {
  list.mockRejectedValue(
    new ApiError(
      { code: status === 400 ? 'VALIDATION_ERROR' : 'RATE_LIMITED', message: 'Rejected' },
      status,
    ),
  );
  const { result } = renderHook(() => useSavedRecords(defaultListParams), { wrapper });
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(list).toHaveBeenCalledOnce();
});

it('loads detail with a list-summary header, and skips invalid UUIDs', async () => {
  const { items } = savedPages.find((page) => page.items.some(({ id }) => id === savedColombo.id))!;
  client.setQueryData(historyKeys.list(defaultListParams), { ...savedPages[0], items });
  get.mockResolvedValue(savedColombo);
  const { result, rerender } = renderHook(({ id }) => useSavedRecord(id), {
    wrapper,
    initialProps: { id: savedColombo.id },
  });
  expect(result.current.summary?.id).toBe(savedColombo.id);
  expect(result.current.data).toBeUndefined();
  await waitFor(() => expect(result.current.data).toEqual(savedColombo));
  rerender({ id: 'incorrect' });
  expect(result.current.notFound).toBe(true);
  expect(get).toHaveBeenCalledOnce();
});
