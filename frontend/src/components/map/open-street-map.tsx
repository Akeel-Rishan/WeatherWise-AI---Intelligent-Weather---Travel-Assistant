'use client';

import {
  circle,
  divIcon,
  map as createMap,
  marker,
  popup as createPopup,
  tileLayer,
  type DivIcon,
  type LatLngBoundsExpression,
  type LeafletMouseEvent,
  type Map as LeafletMap,
} from 'leaflet';
import { X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import 'leaflet/dist/leaflet.css';
import '@/styles/open-street-map.css';

import { Button } from '@/components/ui/button';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { mapCamera, mapCenter, mapPanLimits, panOffset } from '@/lib/map/camera';
import {
  MAP_LOAD_TIMEOUT_MS,
  MAP_RESTRICTION,
  MAP_TILE_URL,
  MAX_ZOOM,
  MIN_ZOOM,
} from '@/lib/map/constants';
import { normalizePoint, toPinParam, type MapPoint } from '@/lib/map/geo';
import { shouldAnimate } from '@/lib/motion';

import { MapSkeleton } from './map-skeleton';
import { MapStatusNotice } from './map-status-notice';
import type { WeatherMapProps } from './map-types';
import { markerPinPath } from './marker-icons';

const { north, south, west, east } = MAP_RESTRICTION.latLngBounds;
const mapBounds: LatLngBoundsExpression = [
  [south, west],
  [north, east],
];
const pinMarkup = `<svg viewBox="0 0 32 40" width="32" height="40" aria-hidden="true"><path d="${markerPinPath}"/><circle cx="16" cy="15" r="4"/></svg>`;

function pinIcon(variant: 'selected' | 'pin') {
  return divIcon({
    className: 'wx-osm-marker',
    html: `<span class="wx-marker wx-marker-${variant}">${pinMarkup}</span>`,
    iconSize: [32, 40],
    iconAnchor: [16, 38],
  });
}

const selectedMarker = pinIcon('selected');
const droppedMarker = pinIcon('pin');
const userMarker = divIcon({
  className: 'wx-osm-marker',
  html: '<span class="wx-marker wx-marker-user"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="8"/></svg></span>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function MapInteractions({
  map,
  animate,
  onCommands,
  onPin,
  onZoom,
  onPanLimits,
  target,
}: Pick<WeatherMapProps, 'onCommands' | 'onPin' | 'onZoom' | 'onPanLimits' | 'target'> & {
  map: LeafletMap;
  animate: boolean;
}) {
  const camera = useRef<{ map: LeafletMap; key: string } | null>(null);
  useEffect(() => {
    const click = ({ latlng }: LeafletMouseEvent) => onPin?.(normalizePoint(latlng), map.getZoom());
    map.on('click', click);
    return () => {
      map.off('click', click);
    };
  }, [map, onPin]);

  useEffect(() => {
    const container = map.getContainer();
    const readLimits = () => {
      const bounds = map.getBounds();
      return mapPanLimits({
        north: bounds.getNorth(),
        south: bounds.getSouth(),
        west: bounds.getWest(),
        east: bounds.getEast(),
      });
    };
    const update = () => {
      onZoom?.(map.getZoom());
      onPanLimits?.(readLimits());
    };
    map.on('moveend', update);
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(container);
    onCommands?.({
      zoomIn: () => map.zoomIn(1, { animate }),
      zoomOut: () => map.zoomOut(1, { animate }),
      center: () => normalizePoint(map.getCenter()),
      pan: (direction) => {
        if (readLimits().includes(direction)) return;
        const { x, y } = map.getSize();
        const [dx, dy] = panOffset(direction, x, y);
        map.panBy([dx, dy], { animate });
      },
    });
    update();
    return () => {
      map.off('moveend', update);
      observer.disconnect();
      onCommands?.(null);
    };
  }, [animate, map, onCommands, onPanLimits, onZoom]);

  useEffect(() => {
    if (!target) return;
    const { point, revision, zoom } = target;
    const key = `${toPinParam(point)}:${zoom}:${revision}`;
    if (camera.current?.map === map && camera.current.key === key) return;
    camera.current = { map, key };
    map.setView(mapCenter(point), zoom, { animate: false });
  }, [map, target]);

  return null;
}

function MapMarker({
  map,
  point,
  icon,
  title,
  accuracyMeters,
}: {
  map: LeafletMap;
  point: MapPoint;
  icon: DivIcon;
  title: string;
  accuracyMeters?: number;
}) {
  const { lat, lon } = point;
  useEffect(() => {
    const position = mapCenter({ lat, lon });
    const accuracy =
      accuracyMeters &&
      circle(position, {
        radius: accuracyMeters,
        interactive: false,
        color: 'var(--primary)',
        fillOpacity: 0.12,
      }).addTo(map);
    const pin = marker(position, { icon, title, interactive: false, keyboard: false }).addTo(map);
    return () => {
      if (accuracy) accuracy.remove();
      pin.remove();
    };
  }, [accuracyMeters, icon, lat, lon, map, title]);
  return null;
}

function PointPopup({
  map,
  animate,
  point,
  children,
  onClose,
}: {
  map: LeafletMap;
  animate: boolean;
  point: MapPoint;
  children: ReactNode;
  onClose: () => void;
}) {
  const [content] = useState(() => document.createElement('div'));
  const container = map.getContainer();
  const { lat, lon } = point;

  useEffect(() => {
    const overlay = createPopup({
      offset: [0, -22],
      autoPan: animate,
      autoPanPaddingTopLeft: [50, 12],
      autoPanPaddingBottomRight: [10, 24],
      closeButton: false,
      closeOnClick: false,
      closeOnEscapeKey: false,
      maxWidth: 280,
      maxHeight: Math.max(160, map.getSize().y - 110),
    })
      .setLatLng(mapCenter({ lat, lon }))
      .setContent(content)
      .openOn(map);
    const observer = new ResizeObserver(() => overlay.update());
    observer.observe(content);
    return () => {
      observer.disconnect();
      overlay.remove();
    };
  }, [animate, content, lat, lon, map]);

  useEffect(() => {
    const surface = container.closest('[data-weather-map-surface]') ?? container;
    function onEscape(event: Event) {
      if (!(event instanceof KeyboardEvent) || event.key !== 'Escape' || event.defaultPrevented)
        return;
      event.preventDefault();
      onClose();
      container.focus({ preventScroll: true });
    }
    surface.addEventListener('keydown', onEscape);
    return () => surface.removeEventListener('keydown', onEscape);
  }, [container, onClose]);

  return createPortal(
    <div className="relative pr-7">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Close popup"
        className="absolute -top-2 -right-2 size-10"
        onClick={() => {
          onClose();
          container.focus({ preventScroll: true });
        }}
      >
        <X aria-hidden />
      </Button>
      {children}
    </div>,
    content,
  );
}

export function OpenStreetMap({
  variant,
  selected,
  pin,
  popup,
  user,
  target,
  onPin,
  onPopupClose,
  onCommands,
  onZoom,
  onPanLimits,
}: WeatherMapProps) {
  const preview = variant === 'preview';
  const instructionsId = useId();
  const animate = shouldAnimate(usePrefersReducedMotion());
  const online = useOnlineStatus();
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [hasTiles, setHasTiles] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const selectedPoint =
    selected && normalizePoint({ lat: selected.latitude, lng: selected.longitude });
  const [initial] = useState(() =>
    target
      ? { center: mapCenter(target.point), zoom: target.zoom }
      : pin
        ? mapCamera(pin, 'pin')
        : mapCamera(selectedPoint, preview ? 'preview' : 'selected'),
  );
  const previewTarget =
    preview && selectedPoint
      ? { point: selectedPoint, zoom: mapCamera(selectedPoint, 'preview').zoom, revision: 0 }
      : null;
  const popupPoint = popup?.owner === 'pin' ? pin : user?.point;

  const mount = useCallback(
    (container: HTMLDivElement | null) => {
      if (!container) return;
      const motion = shouldAnimate();
      const instance = createMap(container, {
        ...initial,
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        maxBounds: mapBounds,
        maxBoundsViscosity: 1,
        zoomControl: false,
        attributionControl: false,
        keyboard: true,
        scrollWheelZoom: !preview,
        closePopupOnClick: false,
        zoomAnimation: motion,
        fadeAnimation: motion,
      });
      setMap(instance);
      return () => {
        instance.remove();
      };
    },
    [initial, preview],
  );

  useEffect(() => {
    if (!map) return;
    let tileError = false;
    const layer = tileLayer(MAP_TILE_URL, {
      noWrap: true,
      updateWhenIdle: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
    })
      .on({
        loading: () => {
          tileError = false;
        },
        tileerror: () => {
          tileError = true;
        },
        tileload: () => setHasTiles(true),
        load: () => setFailed(tileError),
      })
      .addTo(map);
    return () => {
      layer.remove();
    };
  }, [attempt, map]);

  useEffect(() => {
    if (!online || hasTiles || failed) return;
    const timer = window.setTimeout(() => setFailed(true), MAP_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [attempt, online, hasTiles, failed]);

  return (
    <>
      <div
        ref={mount}
        className="wx-osm h-full w-full"
        role="region"
        aria-label="Interactive weather map"
        aria-describedby={instructionsId}
      />
      <p id={instructionsId} className="sr-only">
        {preview
          ? 'Use the arrow keys to move the map.'
          : 'Use the arrow keys or pan buttons to move the map.'}
      </p>
      {map && (
        <>
          <MapInteractions
            map={map}
            animate={animate}
            target={previewTarget ?? target}
            onPin={onPin}
            onCommands={hasTiles ? onCommands : undefined}
            onZoom={onZoom}
            onPanLimits={onPanLimits}
          />
          {selected && selectedPoint && (
            <MapMarker
              map={map}
              point={selectedPoint}
              icon={selectedMarker}
              title={selected.name}
            />
          )}
          {!preview && pin && (
            <MapMarker map={map} point={pin} icon={droppedMarker} title="Dropped pin" />
          )}
          {!preview && user && (
            <MapMarker
              map={map}
              point={user.point}
              icon={userMarker}
              accuracyMeters={user.accuracyMeters}
              title="Your location"
            />
          )}
          {!preview && popup && popupPoint && (
            <PointPopup
              key={`${popup.owner}:${popup.revision}`}
              map={map}
              animate={animate}
              point={popupPoint}
              onClose={() => onPopupClose?.(popup.owner)}
            >
              {popup.content}
            </PointPopup>
          )}
        </>
      )}
      <a
        className="absolute right-0 bottom-0 z-10 rounded-tl bg-card px-2 py-0.5 text-xs text-brand-text underline"
        href="https://www.openstreetmap.org/copyright"
      >
        © OpenStreetMap contributors
      </a>
      {online && !hasTiles && !failed && (
        <div className="absolute inset-0 z-10">
          <MapSkeleton variant={variant} />
        </div>
      )}
      {(!online || failed) && (
        <MapStatusNotice
          failure="network"
          overlay={hasTiles}
          onRetry={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        />
      )}
    </>
  );
}
