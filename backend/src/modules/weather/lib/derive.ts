import type { UvLevel } from '../weather.types.js';
import { roundOne } from './units.js';

export const COMPASS_POINTS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;

export function degreesToCompass(
  degrees: number | null | undefined,
): (typeof COMPASS_POINTS)[number] | null {
  if (degrees == null || !Number.isFinite(degrees)) return null;
  const normalized = ((degrees % 360) + 360) % 360;
  return COMPASS_POINTS[Math.floor((normalized + 11.25) / 22.5) % COMPASS_POINTS.length];
}

export function getUvLevel(uv: number | null | undefined): UvLevel | null {
  if (uv == null || !Number.isFinite(uv) || uv < 0) return null;
  if (uv < 3) return { level: 'low', label: 'Low' };
  if (uv < 6) return { level: 'moderate', label: 'Moderate' };
  if (uv < 8) return { level: 'high', label: 'High' };
  if (uv < 11) return { level: 'very-high', label: 'Very high' };
  return { level: 'extreme', label: 'Extreme' };
}

export function getDaylightHours(seconds: number | null | undefined): number | null {
  return seconds == null || !Number.isFinite(seconds) ? null : roundOne(seconds / 3_600);
}
