import {
  DEFAULT_MAP_VIEW,
  MAP_RESTRICTION,
  ZOOM_LOCATE,
  ZOOM_PIN,
  ZOOM_PREVIEW,
  ZOOM_SELECTED,
} from './constants';
import type { MapPoint } from './geo';

export function mapCenter({ lat, lon }: MapPoint) {
  const { north, south } = MAP_RESTRICTION.latLngBounds;
  return { lat: Math.min(north, Math.max(south, lat)), lng: lon };
}

const zoomByTarget = {
  selected: ZOOM_SELECTED,
  pin: ZOOM_PIN,
  locate: ZOOM_LOCATE,
  preview: ZOOM_PREVIEW,
};

export function mapCamera(point?: MapPoint | null, target: keyof typeof zoomByTarget = 'selected') {
  return point ? { center: mapCenter(point), zoom: zoomByTarget[target] } : DEFAULT_MAP_VIEW;
}

const panVectors = {
  north: [0, -1],
  south: [0, 1],
  west: [-1, 0],
  east: [1, 0],
} as const;

export function panOffset(direction: keyof typeof panVectors, width: number, height: number) {
  const [x, y] = panVectors[direction];
  return [x * Math.round(width * 0.35), y * Math.round(height * 0.35)] as const;
}

export function mapPanLimits(bounds: typeof MAP_RESTRICTION.latLngBounds) {
  const edges = MAP_RESTRICTION.latLngBounds;
  const limits: (keyof typeof panVectors)[] = [];
  if (bounds.north >= edges.north - 0.001) limits.push('north');
  if (bounds.south <= edges.south + 0.001) limits.push('south');
  if (bounds.west <= edges.west + 0.001) limits.push('west');
  if (bounds.east >= edges.east - 0.001) limits.push('east');
  return limits;
}

export { shouldAnimate } from '@/lib/motion';
