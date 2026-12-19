'use client';

import type { Marker as LeafletMarker } from 'leaflet';
import { type ReactNode, type Ref } from 'react';
import { Marker } from 'react-leaflet';

import { formatCoordinates } from '@/lib/format-location';
import type { MapPoint } from '@/lib/map/geo';

import { pinIcon } from './marker-icons';

export function PinMarker({
  point,
  markerRef,
  children,
}: {
  point: MapPoint;
  markerRef: Ref<LeafletMarker>;
  children?: ReactNode;
}) {
  const label = `Dropped pin: ${formatCoordinates(point.lat, point.lon)}`;
  return (
    <Marker
      ref={markerRef}
      position={[point.lat, point.lon]}
      icon={pinIcon}
      alt={label}
      title={label}
      keyboard
      eventHandlers={{
        add: ({ target }) => target.getElement()?.setAttribute('aria-label', label),
      }}
    >
      {children}
    </Marker>
  );
}
