import { afterEach, expect, it, vi } from 'vitest';

import { GeolocationError, getCurrentPosition } from './geolocation';

function mockGeolocation() {
  const get = vi.fn<Geolocation['getCurrentPosition']>();
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: get } });
  return get;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('returns only coordinates and supplies the expected browser options', async () => {
  const get = mockGeolocation();
  const position = {
    latitude: 6.92719,
    longitude: 79.86129,
    accuracy: 5,
    altitude: 9,
  } as GeolocationCoordinates;
  get.mockImplementation((success) =>
    success({ coords: position, timestamp: 123 } as GeolocationPosition),
  );
  await expect(getCurrentPosition()).resolves.toEqual({ latitude: 6.92719, longitude: 79.86129 });
  expect(get.mock.calls[0][2]).toEqual({
    enableHighAccuracy: false,
    timeout: 10_000,
    maximumAge: 300_000,
  });
});

it.each([
  [1, 'denied'],
  [2, 'unavailable'],
  [3, 'timeout'],
] as const)('maps browser error %s', async (code, reason) => {
  mockGeolocation().mockImplementation((_success, fail) =>
    fail?.({ code } as GeolocationPositionError),
  );
  await expect(getCurrentPosition()).rejects.toMatchObject({ code: reason });
});

it('handles missing geolocation and insecure contexts', async () => {
  vi.stubGlobal('navigator', {});
  await expect(getCurrentPosition()).rejects.toMatchObject({ code: 'unsupported' });
  vi.stubGlobal('isSecureContext', false);
  await expect(getCurrentPosition()).rejects.toMatchObject({ code: 'insecure-context' });
});

it('times out when the browser never calls back', async () => {
  vi.useFakeTimers();
  mockGeolocation();
  const expected = expect(getCurrentPosition()).rejects.toEqual(new GeolocationError('timeout'));
  await vi.advanceTimersByTimeAsync(10_000);
  await expected;
});
