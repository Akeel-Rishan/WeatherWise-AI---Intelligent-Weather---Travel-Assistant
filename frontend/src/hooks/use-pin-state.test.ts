import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { CLICK_THROTTLE_MS } from '@/lib/map/constants';

import { usePinState } from './use-pin-state';

const navigation = vi.hoisted(() => ({ query: '', replace: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/map',
  useSearchParams: () => new URLSearchParams(navigation.query),
  useRouter: () => navigation,
}));

beforeEach(() => {
  navigation.query = '';
  vi.clearAllMocks();
});

it('reads the initial pin, keeps unrelated params and clears with replace only', () => {
  navigation.query = 'pin=6.9271,79.8612&keep=1';
  const { result } = renderHook(usePinState);
  expect(result.current.pin).toEqual({ lat: 6.9271, lon: 79.8612 });
  act(() => result.current.clearPin());
  expect(result.current.pin).toBeNull();
  expect(navigation.replace).toHaveBeenCalledWith('/map?keep=1', { scroll: false });
  expect(navigation.push).not.toHaveBeenCalled();
});

it('ignores invalid URLs and throttles entire pin changes', () => {
  vi.useFakeTimers({ toFake: ['performance'] });
  try {
    navigation.query = 'pin=95,0';
    const { result } = renderHook(usePinState);
    expect(result.current.pin).toBeNull();
    act(() => expect(result.current.setPin({ lat: 1, lon: 2 })).toBe(true));
    act(() => expect(result.current.setPin({ lat: 3, lon: 4 })).toBe(false));
    expect(result.current.pin).toEqual({ lat: 1, lon: 2 });
    vi.advanceTimersByTime(CLICK_THROTTLE_MS);
    act(() => expect(result.current.setPin({ lat: 3, lon: 4 })).toBe(true));
    expect(navigation.replace).toHaveBeenCalledTimes(2);
    expect(navigation.replace).toHaveBeenLastCalledWith('/map?pin=3%2C4', { scroll: false });
  } finally {
    vi.useRealTimers();
  }
});

it('updates the same history entry locally when an offline route fetch would fail', () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const history = vi.spyOn(window.history, 'replaceState').mockImplementation(() => undefined);
  try {
    const { result } = renderHook(usePinState);
    act(() => result.current.setPin({ lat: 0, lon: 80 }));
    expect(result.current.pin).toEqual({ lat: 0, lon: 80 });
    expect(history).toHaveBeenCalledWith(null, '', '/map?pin=0%2C80');
    expect(navigation.replace).not.toHaveBeenCalled();
  } finally {
    online.mockRestore();
    history.mockRestore();
  }
});
