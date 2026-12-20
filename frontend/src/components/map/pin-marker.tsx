'use client';

import { AdvancedMarker, type AdvancedMarkerRef } from '@vis.gl/react-google-maps';
import type { Ref } from 'react';

import { formatCoordinates } from '@/lib/format-location';
import { mapCenter } from '@/lib/map/camera';
import type { MapPoint } from '@/lib/map/geo';

import { MarkerPin } from './marker-icons';

export function PinMarker({
  point,
  markerRef,
}: {
  point: MapPoint;
  markerRef: Ref<AdvancedMarkerRef>;
}) {
  return (
    <AdvancedMarker
      ref={markerRef}
      title={`Dropped pin: ${formatCoordinates(point.lat, point.lon)}`}
      position={mapCenter(point)}
      anchorTop="-38px"
      clickable
      zIndex={3}
    >
      <MarkerPin variant="pin" />
    </AdvancedMarker>
  );
}
