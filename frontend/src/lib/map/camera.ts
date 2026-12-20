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

export function shouldAnimate(prefersReducedMotion: boolean) {
  return !prefersReducedMotion;
}
