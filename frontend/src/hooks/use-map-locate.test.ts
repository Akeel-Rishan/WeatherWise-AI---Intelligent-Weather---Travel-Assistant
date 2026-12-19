import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import {
  geolocationMessage,
  GeolocationError,
  getCurrentPosition,
  permissionDenied,
  type GeolocationErrorCode,
} from '@/lib/geolocation';

import { useMapLocate } from './use-map-locate';

vi.mock('@/lib/geolocation', async (source) => ({
  ...(await source<typeof import('@/lib/geolocation')>()),
  checkGeolocationSupport: vi.fn(),
  getCurrentPosition: vi.fn(),
  permissionDenied: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(permissionDenied).mockResolvedValue(false);
});

it('requires an explicit action and keeps only rounded coordinates and capped accuracy in memory', async () => {
  vi.mocked(getCurrentPosition).mockResolvedValue({
    latitude: 6.927149,
    longitude: 79.861234,
    accuracy: 7000,
  });
  const prior = { ...localStorage };
  const { result } = renderHook(useMapLocate);
  expect(getCurrentPosition).not.toHaveBeenCalled();
  await act(() => result.current.locate());
  expect(result.current.state).toEqual({
    status: 'success',
    userPoint: { lat: 6.9271, lon: 79.8612 },
    accuracyMeters: 5000,
  });
  expect(getCurrentPosition).toHaveBeenCalledOnce();
  expect({ ...localStorage }).toEqual(prior);
});

it.each<GeolocationErrorCode>([
  'denied',
  'timeout',
  'unavailable',
  'unsupported',
  'insecure-context',
])('surfaces the shared %s copy', async (code) => {
  const error = new GeolocationError(code);
  vi.mocked(getCurrentPosition).mockRejectedValue(error);
  const { result } = renderHook(useMapLocate);
  await act(() => result.current.locate());
  expect(result.current.state).toEqual({ status: 'error', message: geolocationMessage(error) });
});

it('handles a blocked permission without prompting again', async () => {
  vi.mocked(permissionDenied).mockResolvedValue(true);
  const { result } = renderHook(useMapLocate);
  await act(() => result.current.locate());
  expect(result.current.state.status).toBe('error');
  expect(getCurrentPosition).not.toHaveBeenCalled();
});
