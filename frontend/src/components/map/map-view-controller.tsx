'use client';

import { useMap } from '@vis.gl/react-google-maps';
import { useEffect, useRef } from 'react';

import { useMapResize } from '@/hooks/use-map-resize';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { mapCenter } from '@/lib/map/camera';
import { shouldAnimate } from '@/lib/motion';
import { DEFAULT_MAP_VIEW, MAP_RESTRICTION, MAX_ZOOM, MIN_ZOOM } from '@/lib/map/constants';
import { normalizePoint, toPinParam } from '@/lib/map/geo';

import type { MapTarget, PanDirection, WeatherMapProps } from './map-types';

const panVectors = {
  north: [0, -1],
  south: [0, 1],
  west: [-1, 0],
  east: [1, 0],
} as const;

export function panOffset(direction: PanDirection, width: number, height: number) {
  const [x, y] = panVectors[direction];
  return [x * Math.round(width * 0.35), y * Math.round(height * 0.35)] as const;
}

export function MapViewController({
  target,
  onCommands,
  onZoom,
  onPanLimits,
}: Pick<WeatherMapProps, 'onCommands' | 'onZoom' | 'onPanLimits'> & { target?: MapTarget | null }) {
  const map = useMap();
  const reducedMotion = usePrefersReducedMotion();
  const movedTo = useRef('');
  useMapResize(map);

  useEffect(() => {
    if (!map) return;
    const container = map.getDiv();
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', 'Interactive weather map');
    container.setAttribute(
      'aria-description',
      'Use arrow keys or the pan buttons to move the map.',
    );
    const readZoom = () => map.getZoom() ?? DEFAULT_MAP_VIEW.zoom;
    const updateZoom = () => onZoom?.(readZoom());
    const listener = map.addListener('zoom_changed', updateZoom);
    const readLimits = () => {
      const bounds = map.getBounds?.()?.toJSON();
      if (!bounds) return [];
      const edges = MAP_RESTRICTION.latLngBounds;
      const limits: PanDirection[] = [];
      if (bounds.north >= edges.north - 0.001) limits.push('north');
      if (bounds.south <= edges.south + 0.001) limits.push('south');
      if (bounds.west <= edges.west + 0.001) limits.push('west');
      if (bounds.east >= edges.east - 0.001) limits.push('east');
      return limits;
    };
    const idle = map.addListener('idle', () => onPanLimits?.(readLimits()));
    onCommands?.({
      zoomIn: () => map.setZoom(Math.min(MAX_ZOOM, Math.floor(readZoom()) + 1)),
      zoomOut: () => map.setZoom(Math.max(MIN_ZOOM, Math.ceil(readZoom()) - 1)),
      center: () => normalizePoint(map.getCenter()?.toJSON() ?? DEFAULT_MAP_VIEW.center),
      pan: (direction) => {
        if (!readLimits().includes(direction))
          map.panBy(...panOffset(direction, container.clientWidth, container.clientHeight));
      },
    });
    updateZoom();
    return () => {
      listener.remove();
      idle.remove();
      onCommands?.(null);
    };
  }, [map, onCommands, onPanLimits, onZoom]);

  useEffect(() => {
    if (!map || !target) return;
    const { point, revision, zoom } = target;
    const key = `${toPinParam(point)}:${zoom}:${revision}`;
    if (movedTo.current === key) return;
    movedTo.current = key;
    const center = mapCenter(point);
    if (map.getZoom() === zoom && map.getCenter()?.equals(center)) return;
    if (shouldAnimate(reducedMotion)) map.panTo(center);
    else map.setCenter(center);
    if (map.getZoom() !== zoom) map.setZoom(zoom);
  }, [map, reducedMotion, target]);
  return null;
}
