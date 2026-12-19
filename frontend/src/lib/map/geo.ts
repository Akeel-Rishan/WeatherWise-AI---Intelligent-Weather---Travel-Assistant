import { formatCoordinates, roundCoordinate } from '@/lib/format-location';

export type MapPoint = { lat: number; lon: number };

// The antimeridian uses -180, so there is one URL for either representation.
export function normalizeLongitude(value: number) {
  if (value >= -180 && value < 180) return value || 0;
  return ((((value + 180) % 360) + 360) % 360) - 180;
}

export function clampLatitude(value: number) {
  return Math.min(90, Math.max(-90, value));
}

export const roundCoord = roundCoordinate;

export function normalizePoint({ lat, lng }: { lat: number; lng: number }): MapPoint {
  return {
    lat: roundCoord(clampLatitude(lat)),
    lon: normalizeLongitude(roundCoord(normalizeLongitude(lng))),
  };
}

export function isValidPoint({ lat, lon }: MapPoint) {
  return (
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    Number.isFinite(lon) &&
    lon >= -180 &&
    lon <= 180
  );
}

const coordinate = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/u;
export function parsePinParam(value: string | null): MapPoint | null {
  const parts = value?.split(',').map((part) => part.trim());
  if (parts?.length !== 2 || !parts.every((part) => coordinate.test(part))) return null;
  const [lat, lon] = parts.map(Number);
  return isValidPoint({ lat, lon }) ? normalizePoint({ lat, lng: lon }) : null;
}

export function toPinParam({ lat, lon }: MapPoint) {
  const point = normalizePoint({ lat, lng: lon });
  return `${point.lat},${point.lon}`;
}

export function spokenCoordinates({ lat, lon }: MapPoint) {
  return formatCoordinates(lat, lon)
    .replace('°N', ' north')
    .replace('°S', ' south')
    .replace('°E', ' east')
    .replace('°W', ' west');
}
