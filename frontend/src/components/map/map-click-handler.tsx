'use client';

import { useMap } from '@vis.gl/react-google-maps';
import { useEffect, useRef } from 'react';

import { mapCenter } from '@/lib/map/camera';
import { normalizePoint, type MapPoint } from '@/lib/map/geo';

export function MapClickHandler({ onPin }: { onPin?: (point: MapPoint, zoom: number) => void }) {
  const map = useMap();
  const draggedAt = useRef(-Infinity);

  useEffect(() => {
    if (!map || !onPin) return;
    const drag = map.addListener('dragend', () => {
      draggedAt.current = performance.now();
    });
    const click = map.addListener('click', (event: google.maps.MapMouseEvent) => {
      const point = event.latLng?.toJSON();
      const zoom = map.getZoom();
      if (
        !point ||
        zoom === undefined ||
        ('placeId' in event && event.placeId) ||
        performance.now() - draggedAt.current < 250
      )
        return;
      onPin(normalizePoint(mapCenter(normalizePoint(point))), zoom);
    });
    return () => {
      drag.remove();
      click.remove();
    };
  }, [map, onPin]);
  return null;
}
