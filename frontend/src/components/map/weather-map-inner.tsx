'use client';

import { APIProvider, Map, useAdvancedMarkerRef, type MapEvent } from '@vis.gl/react-google-maps';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';

import '@/styles/google-map-theme.css';

import { useOnlineStatus } from '@/hooks/use-online-status';
import { mapCamera, mapCenter } from '@/lib/map/camera';
import {
  GOOGLE_MAPS,
  MAP_LOAD_TIMEOUT_MS,
  MAP_RESTRICTION,
  MAX_ZOOM,
  MIN_ZOOM,
} from '@/lib/map/constants';
import { normalizePoint } from '@/lib/map/geo';

import { MapClickHandler } from './map-click-handler';
import { MapPointPopup } from './map-point-popup';
import { MapSkeleton } from './map-skeleton';
import { MapStatusNotice, type MapFailure } from './map-status-notice';
import type { WeatherMapProps } from './map-types';
import { MapViewController } from './map-view-controller';
import { PinMarker } from './pin-marker';
import { SelectedMarker } from './selected-marker';
import { UserMarker } from './user-marker';
import { useMapsAuthFailure } from './use-maps-auth-failure';

const libraries = ['marker'];
const OpenStreetMap = dynamic(
  () => import('./open-street-map').then((module) => module.OpenStreetMap),
  {
    ssr: false,
    loading: () => <MapSkeleton />,
  },
);
type LoadFailure = Extract<MapFailure, 'network' | 'auth'>;

export function WeatherMapInner(props: WeatherMapProps) {
  const { apiKey, mapId } = GOOGLE_MAPS;
  return (
    <div className="relative isolate z-0 h-full min-w-0 overflow-hidden rounded-2xl border bg-muted">
      {apiKey && mapId ? (
        <GoogleWeatherMap {...props} apiKey={apiKey} mapId={mapId} />
      ) : (
        <OpenStreetMap {...props} />
      )}
    </div>
  );
}

function GoogleWeatherMap({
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
  apiKey,
  mapId,
}: WeatherMapProps & { apiKey: string; mapId: string }) {
  const preview = variant === 'preview';
  const { resolvedTheme } = useTheme();
  const online = useOnlineStatus();
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [pinRef, pinMarker] = useAdvancedMarkerRef();
  const [userRef, userMarker] = useAdvancedMarkerRef();
  const lastFailure = useRef<LoadFailure | null>(null);
  const [camera, setCamera] = useState<ReturnType<typeof mapCamera> | null>(null);
  const selectedPoint = selected
    ? normalizePoint({ lat: selected.latitude, lng: selected.longitude })
    : null;
  const initial = target
    ? { center: mapCenter(target.point), zoom: target.zoom }
    : pin
      ? mapCamera(pin, 'pin')
      : mapCamera(selectedPoint, preview ? 'preview' : 'selected');
  const previewTarget =
    preview && selectedPoint
      ? { point: selectedPoint, zoom: mapCamera(selectedPoint, 'preview').zoom, revision: 0 }
      : null;

  const authFailed = useCallback(() => {
    lastFailure.current = 'auth';
    setFailure('auth');
  }, []);
  useMapsAuthFailure(authFailed);
  const networkFailed = useCallback(() => {
    setFailure(lastFailure.current === 'auth' ? 'auth' : 'network');
  }, []);
  const tilesLoaded = useCallback(() => {
    if (lastFailure.current === 'auth') return;
    setReady(true);
    setFailure(null);
  }, []);

  useEffect(() => {
    if (ready || failure || !online) return;
    const timer = window.setTimeout(networkFailed, MAP_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [attempt, failure, networkFailed, online, ready]);

  const trackCamera = useCallback(({ map }: MapEvent) => {
    const center = map.getCenter()?.toJSON();
    const zoom = map.getZoom();
    if (center && zoom !== undefined) setCamera({ center, zoom });
  }, []);
  const visibleFailure = failure ?? (online ? null : 'network');

  function retry() {
    lastFailure.current = null;
    setReady(false);
    setFailure(null);
    setAttempt((value) => value + 1);
  }

  // Use the last camera when Google reconstructs the map after a theme change or retry.
  const defaults = camera ?? initial;
  return (
    <>
      <APIProvider key={attempt} apiKey={apiKey} libraries={libraries} onError={networkFailed}>
        {failure !== 'auth' && (
          <Map
            className="wx-google-map h-full w-full"
            defaultCenter={defaults.center}
            defaultZoom={defaults.zoom}
            mapId={mapId}
            colorScheme={resolvedTheme === 'dark' ? 'DARK' : 'LIGHT'}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            restriction={MAP_RESTRICTION}
            disableDefaultUI
            keyboardShortcuts
            clickableIcons={false}
            gestureHandling="greedy"
            scrollwheel={!preview}
            headingInteractionEnabled={false}
            tiltInteractionEnabled={false}
            onIdle={trackCamera}
            onTilesLoaded={tilesLoaded}
          >
            {/* Future weather overlays belong in this map once overlay data is available. */}
            <MapClickHandler onPin={onPin} />
            <MapViewController
              target={previewTarget ?? target}
              onCommands={ready ? onCommands : undefined}
              onZoom={onZoom}
              onPanLimits={onPanLimits}
            />
            {selected && selectedPoint && (
              <SelectedMarker point={selectedPoint} name={selected.name} keyboard={!preview} />
            )}
            {/* Add multi-destination markers and route polylines here in a later phase. */}
            {!preview && pin && <PinMarker point={pin} markerRef={pinRef} />}
            {!preview && user && (
              <UserMarker
                point={user.point}
                accuracyMeters={user.accuracyMeters}
                markerRef={userRef}
              />
            )}
            {!preview && popup && (
              <MapPointPopup
                key={`${popup.owner}:${popup.revision}`}
                anchor={popup.owner === 'pin' ? pinMarker : userMarker}
                waitForCamera={target?.revision === popup.revision && popup.revision > 0}
                onClose={() => onPopupClose?.(popup.owner)}
              >
                {popup.content}
              </MapPointPopup>
            )}
          </Map>
        )}
      </APIProvider>
      {!ready && !visibleFailure && (
        <div className="absolute inset-0 z-10">
          <MapSkeleton variant={variant} />
        </div>
      )}
      {visibleFailure && (
        <MapStatusNotice
          failure={visibleFailure}
          onRetry={retry}
          overlay={ready && failure !== 'auth'}
        />
      )}
    </>
  );
}
