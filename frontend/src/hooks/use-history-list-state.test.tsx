import { act, renderHook } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useHistoryListState, useSavedRecordsBackLink } from './use-history-list-state';

const navigation = vi.hoisted(() => {
  let url = '';
  const listeners = new Set<() => void>();
  const set = (query: string) => {
    url = query;
    listeners.forEach((callback) => callback());
  };
  return {
    get: () => url,
    set,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    router: { replace: vi.fn(), push: vi.fn() },
  };
});
vi.mock('next/navigation', () => ({
  usePathname: () => '/history/saved',
  useRouter: () => navigation.router,
  useSearchParams: () =>
    new URLSearchParams(useSyncExternalStore(navigation.subscribe, navigation.get)),
}));

beforeEach(() => {
  navigation.set('');
  navigation.router.replace.mockReset();
  navigation.router.push.mockReset();
  sessionStorage.clear();
});
afterEach(() => vi.useRealTimers());

it('writes a single debounced search, returns to page one, and responds to browser URL changes', () => {
  vi.useFakeTimers();
  navigation.set('page=3');
  const { result } = renderHook(() => useHistoryListState());
  act(() => result.current.setSearch('C'));
  act(() => vi.advanceTimersByTime(200));
  act(() => result.current.setSearch('  Colombo  '));
  act(() => vi.advanceTimersByTime(299));
  expect(navigation.router.replace).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1));
  expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith('/history/saved?q=Colombo', {
    scroll: false,
  });
  act(() => navigation.set('page=2&q=London'));
  expect(result.current.params.page).toBe(2);
  expect(result.current.searchValue).toBe('London');
});

it('pushes explicit pages, replaces filters and makes the active URL available to the back link', () => {
  navigation.set('q=rain');
  const { result } = renderHook(() => useHistoryListState());
  act(() => result.current.change({ page: 2 }, 'page'));
  expect(navigation.router.push).toHaveBeenCalledWith('/history/saved?page=2&q=rain', {
    scroll: false,
  });
  act(() => navigation.set('page=2&q=rain'));
  expect(renderHook(() => useSavedRecordsBackLink()).result.current).toBe(
    '/history/saved?page=2&q=rain',
  );
  act(() => result.current.change({ q: '', pageSize: 10 }));
  expect(navigation.router.replace).toHaveBeenCalledWith('/history/saved', { scroll: false });
});
