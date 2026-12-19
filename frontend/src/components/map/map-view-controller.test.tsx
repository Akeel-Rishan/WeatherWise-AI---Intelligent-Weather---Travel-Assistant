import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { MapViewController } from './map-view-controller';

const map = vi.hoisted(() => ({
  getContainer: vi.fn(() => document.createElement('div')),
  getCenter: vi.fn(() => ({ lat: 6.92, lng: 79.85, equals: () => false })),
  getZoom: vi.fn(() => 8),
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
  stop: vi.fn(),
  setView: vi.fn(),
  flyTo: vi.fn(),
  invalidateSize: vi.fn(),
}));
const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('react-leaflet', () => ({ useMap: () => map, useMapEvent: vi.fn() }));
vi.mock('@/hooks/use-prefers-reduced-motion', () => ({
  usePrefersReducedMotion: () => motion.reduced,
}));

beforeEach(() => {
  vi.clearAllMocks();
  motion.reduced = false;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('moves only on a new target and substitutes a nonanimated view under reduced motion', () => {
  const first = { point: { lat: 7.29, lon: 80.63 }, zoom: 10, revision: 1 };
  const onReady = vi.fn();
  const view = render(<MapViewController target={first} onReady={onReady} />);
  expect(map.flyTo).toHaveBeenCalledExactlyOnceWith([7.29, 80.63], 10, { duration: 0.8 });
  view.rerender(<MapViewController target={{ ...first }} onReady={onReady} />);
  expect(map.flyTo).toHaveBeenCalledOnce();
  motion.reduced = true;
  view.rerender(<MapViewController target={{ ...first, revision: 2 }} onReady={onReady} />);
  expect(map.setView).toHaveBeenCalledExactlyOnceWith([7.29, 80.63], 10, { animate: false });
});

it('coalesces size invalidation into one animation frame with panning disabled', () => {
  let resize: () => void = () => undefined;
  const disconnect = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {
        disconnect();
      }
    },
  );
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
  const view = render(<MapViewController onReady={vi.fn()} />);
  act(() => {
    resize();
    resize();
    resize();
  });
  act(() => vi.advanceTimersToNextFrame());
  expect(map.invalidateSize).toHaveBeenCalledExactlyOnceWith({ pan: false });
  view.unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});
