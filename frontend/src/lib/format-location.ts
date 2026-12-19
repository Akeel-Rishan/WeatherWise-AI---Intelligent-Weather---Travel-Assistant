import type { Location } from '@/types/location';

export function getCountryFlagEmoji(countryCode: string | null | undefined): string | null {
  if (countryCode?.length !== 2 || !/^[a-z]{2}$/i.test(countryCode)) return null;
  const [first, second] = countryCode.toUpperCase();
  return String.fromCodePoint(127397 + first.charCodeAt(0), 127397 + second.charCodeAt(0));
}

export function roundCoordinate(value: number, digits = 4): number {
  return Number(value.toFixed(digits)) || 0;
}

export function formatCoordinates(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(4)}°${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(4)}°${lon < 0 ? 'W' : 'E'}`;
}

export function secondaryLabel({ admin1, country }: Pick<Location, 'admin1' | 'country'>): string {
  const region = admin1?.trim();
  const nation = country?.trim();
  const parts = [region];
  if (region?.toLowerCase() !== nation?.toLowerCase()) parts.push(nation);
  return parts.filter(Boolean).join(', ');
}

const compactPopulation = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatPopulation(value: number | null | undefined): string | null {
  if (value == null || !Number.isFinite(value) || value < 0) return null;
  return compactPopulation.format(value);
}

export function locationToastName({ name, country, displayName, source }: Location): string {
  if (source === 'coordinates' && (name === 'Unnamed location' || name === 'My location')) {
    return displayName;
  }
  return country && country !== name ? `${name}, ${country}` : name;
}

const coordinateNumber = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
// Match the backend's permissive coordinate syntax, including out-of-range values.
const coordinatePattern = new RegExp(
  `^${coordinateNumber}(?:\\s*°)?(?:\\s*[NS])?(?:\\s*,\\s*|\\s+)${coordinateNumber}(?:\\s*°)?(?:\\s*[EW])?$`,
  'i',
);

export function normalizeLocationQuery(query: string): string {
  return query
    .replace(/\s+/gu, ' ')
    .replace(/\p{Cc}/gu, '')
    .replace(/ +/g, ' ')
    .trim();
}

export function looksLikeCoordinates(query: string): boolean {
  return coordinatePattern.test(normalizeLocationQuery(query));
}
