'use client';

import { useCallback, useRef } from 'react';
import { useMap, useMapEvents } from 'react-leaflet';
import type { LeafletMouseEvent } from 'leaflet';

import { normalizePoint, type MapPoint } from '@/lib/map/geo';

export function MapClickHandler({ onPin }: { onPin?: (point: MapPoint, zoom: number) => void }) {
  const draggedAt = useRef(-Infinity);
  const map = useMap();
  const dragend = useCallback(() => {
    draggedAt.current = performance.now();
  }, []);
  const click = useCallback(
    ({ latlng }: LeafletMouseEvent) => {
      if (performance.now() - draggedAt.current < 250) return;
      onPin?.(normalizePoint(latlng), map.getZoom());
    },
    [map, onPin],
  );
  useMapEvents({ dragend, click });
  return null;
}
