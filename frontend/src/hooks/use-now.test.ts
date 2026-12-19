import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { useNow } from './use-now';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('ticks on a wall-clock boundary, pauses while hidden and updates immediately on return', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-19T05:00:14Z'));
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const { result } = renderHook(() => useNow(30_000));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(16_000);
  });
  expect(result.current.toISOString()).toBe('2026-12-19T05:00:30.000Z');
  hidden.mockReturnValue(true);
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(91_000);
  });
  expect(result.current.toISOString()).toBe('2026-12-19T05:00:30.000Z');
  hidden.mockReturnValue(false);
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(result.current.toISOString()).toBe('2026-12-19T05:02:01.000Z');
});
