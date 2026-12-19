import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useDelayedLoading } from './use-delayed-loading';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const advance = (milliseconds: number) =>
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });

it('skips the skeleton for quick responses', () => {
  const { result, rerender } = renderHook(useDelayedLoading, { initialProps: true });
  advance(149);
  expect(result.current).toBe(false);
  rerender(false);
  advance(500);
  expect(result.current).toBe(false);
});

it('keeps a shown skeleton visible for at least 400ms and cleans up', () => {
  const { result, rerender, unmount } = renderHook(useDelayedLoading, { initialProps: true });
  advance(150);
  expect(result.current).toBe(true);
  rerender(false);
  advance(399);
  expect(result.current).toBe(true);
  advance(1);
  expect(result.current).toBe(false);
  rerender(true);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
