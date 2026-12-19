import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { popularLocations } from '@/config/popular-locations';
import { reverseGeocode } from '@/lib/api/locations';
import { useLocationStore } from '@/stores/location-store';

import { useGeolocate } from './use-geolocate';

vi.mock('@/lib/api/locations', () => ({ reverseGeocode: vi.fn() }));
const reverse = vi.mocked(reverseGeocode);

function mockPosition(permission: 'granted' | 'denied' = 'granted') {
  const get = vi.fn<Geolocation['getCurrentPosition']>((success) => {
    const coords = { latitude: 6.9271991, longitude: 79.8612541 } as GeolocationCoordinates;
    success({ coords, timestamp: 123 } as GeolocationPosition);
  });
  vi.stubGlobal('navigator', {
    geolocation: { getCurrentPosition: get },
    permissions: { query: vi.fn().mockResolvedValue({ state: permission }) },
  });
  return get;
}

beforeEach(() => {
  reverse.mockReset();
  useLocationStore.setState({ selectedLocation: null, recentLocations: [] });
});
afterEach(() => vi.unstubAllGlobals());

it('waits for an explicit action and rounds coordinates before reverse geocoding', async () => {
  const get = mockPosition();
  const [colombo] = popularLocations;
  reverse.mockResolvedValue({ location: colombo, cached: false });
  const { result } = renderHook(useGeolocate);
  expect(get).not.toHaveBeenCalled();
  expect(result.current.state.status).toBe('idle');
  await act(async () => {
    await result.current.locate();
  });
  expect(get).toHaveBeenCalledOnce();
  expect(reverse).toHaveBeenCalledWith(6.9272, 79.8613, { signal: expect.any(AbortSignal) });
  expect(result.current.state).toEqual({ status: 'success', location: colombo });
  expect(useLocationStore.getState().selectedLocation).toEqual(colombo);
});

it('still selects coordinates if reverse lookup fails', async () => {
  mockPosition();
  reverse.mockRejectedValue(new Error('offline'));
  const { result } = renderHook(useGeolocate);
  await act(async () => {
    await result.current.locate();
  });
  expect(result.current.state).toMatchObject({
    status: 'success',
    location: { name: 'My location', displayName: '6.9272°N, 79.8613°E' },
  });
  expect(useLocationStore.getState().selectedLocation).toMatchObject({
    latitude: 6.9272,
    longitude: 79.8613,
  });
});

it('explains a denied permission without prompting the browser again', async () => {
  const get = mockPosition('denied');
  const { result } = renderHook(useGeolocate);
  await act(async () => {
    await result.current.locate();
  });
  expect(result.current.state).toMatchObject({
    status: 'error',
    message: expect.stringContaining('browser’s site settings'),
  });
  expect(get).not.toHaveBeenCalled();
  expect(reverse).not.toHaveBeenCalled();
});

it('keeps a newer manual selection when an earlier reverse lookup finishes', async () => {
  mockPosition();
  let resolveReverse: (value: Awaited<ReturnType<typeof reverseGeocode>>) => void = () => undefined;
  reverse.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveReverse = resolve;
      }),
  );
  const { result } = renderHook(useGeolocate);
  let pending: ReturnType<typeof result.current.locate> | undefined;
  await act(async () => {
    pending = result.current.locate();
  });
  expect(result.current.state.status).toBe('resolving');
  const [colombo, kandy] = popularLocations;
  useLocationStore.getState().selectLocation(kandy);
  await act(async () => {
    resolveReverse({ location: colombo, cached: false });
    await pending;
  });
  expect(result.current.state.status).toBe('idle');
  expect(useLocationStore.getState().selectedLocation).toEqual(kandy);
});
