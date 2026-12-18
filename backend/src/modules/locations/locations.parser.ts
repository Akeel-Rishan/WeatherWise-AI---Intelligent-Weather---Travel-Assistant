import { AppError } from '../../utils/AppError.js';

export const latitudeMessage = 'Latitude must be between -90 and 90';
export const longitudeMessage = 'Longitude must be between -180 and 180';

const number = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
const coordinates = new RegExp(
  `^(${number})(?:\\s*°)?(?:\\s*([NS]))?(?:\\s*,\\s*|\\s+)(${number})(?:\\s*°)?(?:\\s*([EW]))?$`,
  'i',
);

type ParsedQuery =
  { kind: 'coordinates'; lat: number; lon: number } | { kind: 'text'; query: string };

export function normalizeLocationQuery(value: string): string {
  return value
    .replace(/\s+/gu, ' ')
    .replace(/\p{Cc}/gu, '')
    .replace(/ +/g, ' ')
    .trim();
}

function signedCoordinate(value: string, direction?: string): number {
  const number = Number(value);
  if (!direction) return number;
  return /[SW]/i.test(direction) ? -Math.abs(number) : Math.abs(number);
}

export function coordinateIssues(lat: number, lon: number, path?: string) {
  const issues = [];
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    issues.push({ path: path ?? 'lat', message: latitudeMessage, source: 'query' });
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    issues.push({ path: path ?? 'lon', message: longitudeMessage, source: 'query' });
  }
  return issues;
}

export function parseLocationQuery(value: string): ParsedQuery {
  const query = normalizeLocationQuery(value);
  if (query.length < 2 || query.length > 100) {
    throw AppError.validation([
      { path: 'q', message: 'Search must contain between 2 and 100 characters', source: 'query' },
    ]);
  }
  const match = coordinates.exec(query);
  if (!match) return { kind: 'text', query };

  const lat = signedCoordinate(match[1], match[2]);
  const lon = signedCoordinate(match[3], match[4]);
  const issues = coordinateIssues(lat, lon, 'q');
  if (issues.length) throw AppError.validation(issues);
  return { kind: 'coordinates', lat, lon };
}
