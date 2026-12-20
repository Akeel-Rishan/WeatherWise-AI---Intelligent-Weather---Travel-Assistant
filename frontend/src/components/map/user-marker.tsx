'use client';

import { AdvancedMarker, useMap, type AdvancedMarkerRef } from '@vis.gl/react-google-maps';
import { useTheme } from 'next-themes';
import { useEffect, type Ref } from 'react';

import { mapCenter } from '@/lib/map/camera';
import type { MapPoint } from '@/lib/map/geo';

import { UserDot } from './marker-icons';

export function UserMarker({
  point,
  accuracyMeters,
  markerRef,
}: {
  point: MapPoint;
  accuracyMeters: number;
  markerRef: Ref<AdvancedMarkerRef>;
}) {
  const map = useMap();
  const { resolvedTheme } = useTheme();
  const { lat, lng } = mapCenter(point);

  useEffect(() => {
    if (!map || accuracyMeters <= 0) return;
    const color = getComputedStyle(map.getDiv()).getPropertyValue('--primary').trim();
    const circle = new google.maps.Circle({
      map,
      center: { lat, lng },
      radius: accuracyMeters,
      clickable: false,
      fillColor: color,
      strokeColor: color,
      fillOpacity: 0.12,
      strokeOpacity: 0.65,
      strokeWeight: 1,
    });
    return () => circle.setMap(null);
  }, [accuracyMeters, lat, lng, map, resolvedTheme]);

  return (
    <AdvancedMarker
      ref={markerRef}
      title="Your location"
      position={{ lat, lng }}
      anchorTop="-50%"
      clickable
      zIndex={2}
    >
      <UserDot />
    </AdvancedMarker>
  );
}
