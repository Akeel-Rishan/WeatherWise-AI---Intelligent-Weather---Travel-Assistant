'use client';

import type { Marker as LeafletMarker } from 'leaflet';
import { type ReactNode, type Ref } from 'react';
import { Circle, Marker } from 'react-leaflet';

import type { MapPoint } from '@/lib/map/geo';

import { userIcon } from './marker-icons';

export function UserMarker({
  point,
  accuracyMeters,
  markerRef,
  children,
}: {
  point: MapPoint;
  accuracyMeters: number;
  markerRef: Ref<LeafletMarker>;
  children?: ReactNode;
}) {
  const center: [number, number] = [point.lat, point.lon];
  const label = 'Your location';
  return (
    <>
      {accuracyMeters > 0 && (
        <Circle
          center={center}
          radius={accuracyMeters}
          interactive={false}
          pathOptions={{
            color: 'var(--primary)',
            fillColor: 'var(--primary)',
            fillOpacity: 0.12,
            weight: 1,
          }}
        />
      )}
      <Marker
        ref={markerRef}
        position={center}
        icon={userIcon}
        alt={label}
        title={label}
        keyboard
        eventHandlers={{
          add: ({ target }) => target.getElement()?.setAttribute('aria-label', label),
        }}
      >
        {children}
      </Marker>
    </>
  );
}
