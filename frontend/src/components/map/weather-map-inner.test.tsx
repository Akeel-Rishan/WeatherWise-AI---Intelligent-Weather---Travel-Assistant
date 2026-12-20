import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect, useState, type ComponentProps } from 'react';
import type { AdvancedMarker, APIProvider, InfoWindow, Map } from '@vis.gl/react-google-maps';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LiveRegion } from '@/components/feedback/live-region';
import { popularLocations } from '@/config/popular-locations';

import { MapViewController } from './map-view-controller';
import { WeatherMapInner } from './weather-map-inner';

const mocks = vi.hoisted(() => ({
  config: { apiKey: '', mapId: '' },
  providerMounted: vi.fn(),
  reduced: false,
  theme: 'light',
  events: new EventTarget(),
  container: null as HTMLElement | null,
  map: {
    getDiv: () => mocks.container!,
    getCenter: vi.fn(() => ({ toJSON: () => ({ lat: 6.92, lng: 79.85 }), equals: () => false })),
    getZoom: vi.fn(() => 8),
    addListener: (name: string, callback: (...args: unknown[]) => void) => {
      const listener = (event: Event) => callback((event as CustomEvent<unknown>).detail);
      mocks.events.addEventListener(name, listener);
      return { remove: () => mocks.events.removeEventListener(name, listener) };
    },
    setZoom: vi.fn(),
    setCenter: vi.fn(),
    panTo: vi.fn(),
  },
}));

vi.mock('@/lib/map/constants', async (original) => ({
  ...(await original<typeof import('@/lib/map/constants')>()),
  GOOGLE_MAPS: mocks.config,
}));
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: mocks.theme }) }));
vi.mock('@/hooks/use-prefers-reduced-motion', () => ({
  usePrefersReducedMotion: () => mocks.reduced,
}));
vi.mock('@vis.gl/react-google-maps', () => ({
  APIProvider: ({ children, onError }: ComponentProps<typeof APIProvider>) => {
    useEffect(() => {
      mocks.providerMounted();
    }, []);
    return (
      <>
        <button onClick={() => onError?.(new Error('Blocked script'))}>Fail provider</button>
        {children}
      </>
    );
  },
  Map: ({
    children,
    defaultCenter,
    defaultZoom,
    colorScheme,
    restriction,
    onTilesLoaded,
    scrollwheel,
  }: ComponentProps<typeof Map>) => (
    <div
      ref={(element) => {
        if (element) mocks.container = element;
      }}
      data-testid="provider-map"
      data-center={JSON.stringify(defaultCenter)}
      data-zoom={defaultZoom}
      data-scheme={colorScheme}
      data-bounds={JSON.stringify(restriction)}
      data-scrollwheel={scrollwheel}
    >
      <button
        onClick={() =>
          onTilesLoaded?.({ map: mocks.map, type: 'tilesloaded' } as unknown as Parameters<
            NonNullable<typeof onTilesLoaded>
          >[0])
        }
      >
        Load tiles
      </button>
      {children}
    </div>
  ),
  useMap: () => mocks.map,
  useAdvancedMarkerRef: () => {
    const [marker, ref] = useState<object | null>(null);
    return [ref, marker];
  },
  AdvancedMarker: ({ children, title, ref }: ComponentProps<typeof AdvancedMarker>) => (
    <button ref={ref as React.Ref<HTMLButtonElement>} aria-label={title ?? undefined}>
      {children}
    </button>
  ),
  InfoWindow: ({
    children,
    ariaLabel,
    disableAutoPan,
    onCloseClick,
  }: ComponentProps<typeof InfoWindow>) => (
    <div role="dialog" aria-label={ariaLabel ?? undefined} data-disable-autopan={disableAutoPan}>
      {children}
      <button onClick={onCloseClick}>Provider close</button>
    </div>
  ),
}));

const place = popularLocations[0];
const point = { lat: 7.29, lon: 80.63 };
const center = { lat: point.lat, lng: point.lon };
const props = { variant: 'full', selected: place } as const;
const withRegion = (child: React.ReactNode) => (
  <LiveRegion>
    <div data-weather-map-surface>{child}</div>
  </LiveRegion>
);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.config.apiKey = 'mock-browser-key';
  mocks.config.mapId = 'mock-map-id';
  mocks.container = document.createElement('div');
  mocks.reduced = false;
  mocks.theme = 'light';
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the Google map renderer', () => {
  it('keeps the SDK unmounted when the browser key or map ID is missing', () => {
    mocks.config.apiKey = '';
    const view = render(withRegion(<WeatherMapInner {...props} />));
    expect(screen.getByRole('status')).toHaveTextContent('Map unavailable: API key not configured');
    expect(screen.getByText('Use the search or the panel.')).toBeVisible();
    mocks.config.apiKey = 'mock-browser-key';
    mocks.config.mapId = '';
    view.rerender(withRegion(<WeatherMapInner {...props} />));
    expect(screen.getByRole('status')).toHaveTextContent('Map unavailable: Map ID not configured');
    expect(mocks.providerMounted).not.toHaveBeenCalled();
  });

  it('shows the load skeleton and ready controls, retries a network failure and clears the notice on recovery', () => {
    const onCommands = vi.fn();
    render(withRegion(<WeatherMapInner {...props} onCommands={onCommands} />));
    expect(screen.getByRole('status', { name: 'Loading map' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Fail provider' }));
    expect(screen.getByRole('status')).toHaveTextContent('Check your connection.');
    expect(onCommands).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry map' }));
    expect(mocks.providerMounted).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Load tiles' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(onCommands).toHaveBeenCalledWith(
      expect.objectContaining({ center: expect.any(Function) }),
    );
  });

  it('replaces the map with the auth notice and restores the previous auth callback on unmount', () => {
    const previous = vi.fn();
    vi.stubGlobal('gm_authFailure', previous);
    const view = render(withRegion(<WeatherMapInner {...props} />));
    act(() => Reflect.get(window, 'gm_authFailure')());
    expect(previous).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent(
      'check the Google Maps API key and billing',
    );
    expect(screen.queryByTestId('provider-map')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Load tiles' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    view.unmount();
    expect(Reflect.get(window, 'gm_authFailure')).toBe(previous);
  });

  it('prioritizes a URL pin, anchors its popup and sends its owner when closed', async () => {
    const onPopupClose = vi.fn();
    const popup = { revision: 0, owner: 'pin', content: <p>Pin weather</p> } as const;
    render(
      withRegion(
        <WeatherMapInner {...props} pin={point} popup={popup} onPopupClose={onPopupClose} />,
      ),
    );
    expect(screen.getByTestId('provider-map')).toHaveAttribute(
      'data-center',
      JSON.stringify(center),
    );
    expect(screen.getByRole('button', { name: /^Dropped pin:/ })).toBeVisible();
    expect(await screen.findByRole('dialog', { name: 'Point weather' })).toHaveTextContent(
      'Pin weather',
    );
    const close = screen.getByRole('button', { name: 'Close popup' });
    fireEvent.keyDown(close, { key: 'Escape' });
    expect(onPopupClose).toHaveBeenCalledExactlyOnceWith('pin');
  });

  it('keeps the preview passive on the wheel and hands off normalized map clicks', async () => {
    mocks.theme = 'dark';
    const onPin = vi.fn();
    render(withRegion(<WeatherMapInner {...props} variant="preview" onPin={onPin} />));
    const preview = screen.getByTestId('provider-map');
    expect(preview).toHaveAttribute('data-scheme', 'DARK');
    expect(preview).toHaveAttribute('data-scrollwheel', 'false');
    expect(preview).toHaveAttribute('data-zoom', '9');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const click = new CustomEvent('click', {
      detail: { latLng: { toJSON: () => ({ lat: 88, lng: 190.123456 }) } },
    });
    mocks.events.dispatchEvent(click);
    await waitFor(() =>
      expect(onPin).toHaveBeenCalledExactlyOnceWith({ lat: 85, lon: -169.8765 }, 8),
    );
    mocks.events.dispatchEvent(new Event('dragend'));
    mocks.events.dispatchEvent(click);
    mocks.events.dispatchEvent(new CustomEvent('click', { detail: { latLng: null } }));
    expect(onPin).toHaveBeenCalledOnce();
  });
});

it('moves the camera only for new targets and centers immediately with reduced motion', () => {
  const target = { point, zoom: 10, revision: 1 };
  const view = render(<MapViewController target={target} />);
  expect(mocks.map.panTo).toHaveBeenCalledExactlyOnceWith(center);
  expect(mocks.map.setZoom).toHaveBeenCalledExactlyOnceWith(10);
  view.rerender(<MapViewController target={{ ...target }} />);
  expect(mocks.map.panTo).toHaveBeenCalledOnce();
  mocks.reduced = true;
  view.rerender(<MapViewController target={{ ...target, revision: 2 }} />);
  expect(mocks.map.setCenter).toHaveBeenCalledExactlyOnceWith(center);
});

it('coalesces actual size changes and preserves the center if a provider resize moves it', () => {
  let resize: () => void = () => undefined;
  const disconnect = vi.fn();
  const trigger = vi.fn();
  vi.stubGlobal('google', { maps: { event: { trigger } } });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
  const view = render(<MapViewController />);
  resize();
  act(() => vi.advanceTimersToNextFrame());
  expect(trigger).not.toHaveBeenCalled();
  Object.defineProperty(mocks.container, 'clientWidth', { value: 600 });
  resize();
  resize();
  act(() => vi.advanceTimersToNextFrame());
  expect(trigger).toHaveBeenCalledExactlyOnceWith(mocks.map, 'resize');
  expect(mocks.map.setCenter).toHaveBeenCalledOnce();
  view.unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});
