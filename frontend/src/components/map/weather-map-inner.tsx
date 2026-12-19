'use client';

import { Browser, type Marker } from 'leaflet';
import { useCallback, useRef, useState } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';

import 'leaflet/dist/leaflet.css';
import '@/styles/leaflet-theme.css';

import { useMapTiles } from '@/hooks/use-map-tiles';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import {
  DEFAULT_MAP_VIEW,
  MAX_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
  TILE_ATTRIBUTION,
  TILE_URL,
  ZOOM_PIN,
  ZOOM_PREVIEW,
  ZOOM_SELECTED,
} from '@/lib/map/constants';
import { normalizePoint } from '@/lib/map/geo';

import { MapClickHandler } from './map-click-handler';
import { MapPointPopup } from './map-point-popup';
import { MapSkeleton } from './map-skeleton';
import { MapTileNotice } from './map-tile-notice';
import type { WeatherMapProps } from './map-types';
import { MapViewController } from './map-view-controller';
import { PinMarker } from './pin-marker';
import { SelectedMarker } from './selected-marker';
import { UserMarker } from './user-marker';

export function WeatherMapInner({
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
}: WeatherMapProps) {
  const preview = variant === 'preview';
  const reducedMotion = usePrefersReducedMotion();
  const tiles = useMapTiles();
  const [ready, setReady] = useState(false);
  const didReady = useCallback(() => setReady(true), []);
  const pinMarker = useRef<Marker>(null);
  const userMarker = useRef<Marker>(null);
  const selectedPoint = selected
    ? normalizePoint({ lat: selected.latitude, lng: selected.longitude })
    : null;
  const initial = pin ?? selectedPoint;
  const center: [number, number] = initial ? [initial.lat, initial.lon] : DEFAULT_MAP_VIEW.center;
  const zoom = pin
    ? ZOOM_PIN
    : selectedPoint
      ? preview
        ? ZOOM_PREVIEW
        : ZOOM_SELECTED
      : DEFAULT_MAP_VIEW.zoom;
  const previewTarget =
    preview && selectedPoint
      ? { point: selectedPoint, zoom: ZOOM_PREVIEW, revision: 0 }
      : undefined;

  return (
    <div className="relative isolate z-0 h-full min-w-0 overflow-hidden rounded-2xl border bg-muted">
      <MapContainer
        center={center}
        zoom={zoom}
        className="wx-leaflet isolate z-0 h-full w-full"
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        maxBounds={MAX_BOUNDS}
        maxBoundsViscosity={1}
        worldCopyJump={false}
        zoomControl={false}
        attributionControl
        keyboard
        scrollWheelZoom={!preview}
        closePopupOnClick={false}
        zoomAnimation={!reducedMotion}
        fadeAnimation={!reducedMotion}
      >
        <TileLayer
          key={tiles.revision}
          url={TILE_URL}
          attribution={TILE_ATTRIBUTION}
          noWrap
          crossOrigin="anonymous"
          updateWhenIdle={Browser.mobile}
          eventHandlers={{ tileerror: tiles.tileError, tileload: tiles.tileLoaded }}
        />
        {/* Register weather overlay panes and their controls here when overlay data is available. */}
        <MapClickHandler onPin={onPin} />
        <MapViewController
          target={previewTarget ?? target}
          onCommands={onCommands}
          onZoom={onZoom}
          onReady={didReady}
        />
        {selected && selectedPoint && (
          <SelectedMarker
            key={selected.id}
            point={selectedPoint}
            name={selected.name}
            keyboard={!preview}
          />
        )}
        {/* Additional destinations and route polylines belong in separate panes. */}
        {!preview && pin && (
          <PinMarker point={pin} markerRef={pinMarker}>
            {popup?.owner === 'pin' && (
              <MapPointPopup
                marker={pinMarker}
                revision={popup.revision}
                waitForFlight={Boolean(
                  target && target.revision > 0 && target.revision === popup.revision,
                )}
                onClose={() => onPopupClose?.('pin')}
              >
                {popup.content}
              </MapPointPopup>
            )}
          </PinMarker>
        )}
        {!preview && user && (
          <UserMarker
            point={user.point}
            accuracyMeters={user.accuracyMeters}
            markerRef={userMarker}
          >
            {popup?.owner === 'user' && (
              <MapPointPopup
                marker={userMarker}
                revision={popup.revision}
                waitForFlight={Boolean(target && target.revision === popup.revision)}
                onClose={() => onPopupClose?.('user')}
              >
                {popup.content}
              </MapPointPopup>
            )}
          </UserMarker>
        )}
      </MapContainer>
      {!ready && (
        <div className="absolute inset-0 z-10">
          <MapSkeleton variant={variant} />
        </div>
      )}
      {tiles.failed && <MapTileNotice onRetry={tiles.retry} />}
    </div>
  );
}
