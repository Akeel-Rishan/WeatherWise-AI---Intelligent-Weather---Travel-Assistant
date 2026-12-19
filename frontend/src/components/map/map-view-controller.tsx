'use client';

import { useEffect, useRef } from 'react';
import { useMap, useMapEvent } from 'react-leaflet';

import { useMapResize } from '@/hooks/use-map-resize';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { normalizePoint } from '@/lib/map/geo';

import type { MapTarget, WeatherMapProps } from './map-types';

export function MapViewController({
  target,
  onCommands,
  onZoom,
  onReady,
}: Pick<WeatherMapProps, 'onCommands' | 'onZoom'> & {
  target?: MapTarget | null;
  onReady: () => void;
}) {
  const map = useMap();
  const reducedMotion = usePrefersReducedMotion();
  const movedTo = useRef('');
  useMapResize(map);
  useMapEvent('zoomend', () => onZoom?.(map.getZoom()));

  useEffect(() => {
    const container = map.getContainer();
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', 'Interactive weather map');
    map.attributionControl?.setPrefix(false);
    onCommands?.({
      zoomIn: () => {
        map.zoomIn(1, { animate: !reducedMotion });
      },
      zoomOut: () => {
        map.zoomOut(1, { animate: !reducedMotion });
      },
      center: () => normalizePoint(map.getCenter()),
    });
    onZoom?.(map.getZoom());
    onReady();
    return () => onCommands?.(null);
  }, [map, onCommands, onZoom, onReady, reducedMotion]);

  useEffect(() => {
    if (!target) {
      movedTo.current = '';
      return;
    }
    const { point, revision, zoom } = target;
    const key = `${point.lat},${point.lon}:${zoom}:${revision}`;
    if (movedTo.current === key) return;
    movedTo.current = key;
    const current = map.getCenter();
    if (map.getZoom() === zoom && current.equals([point.lat, point.lon], 0.00001)) return;
    map.stop();
    if (reducedMotion) map.setView([point.lat, point.lon], zoom, { animate: false });
    else map.flyTo([point.lat, point.lon], zoom, { duration: 0.8 });
  }, [map, reducedMotion, target]);
  return null;
}
