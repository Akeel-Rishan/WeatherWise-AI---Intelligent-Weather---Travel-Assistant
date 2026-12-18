import { coordinateIssues } from './locations.parser.js';
import type { Location, NominatimResult, OpenMeteoResult } from './locations.types.js';

function clean(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

function countryCode(value: string | null | undefined): string | null {
  const code = clean(value)?.toUpperCase();
  return code && /^[A-Z]{2}$/.test(code) ? code : null;
}

function label(...parts: (string | null | undefined)[]): string {
  const seen = new Set<string>();
  return parts
    .map(clean)
    .filter((part): part is string => {
      if (!part || seen.has(part.toLowerCase())) return false;
      seen.add(part.toLowerCase());
      return true;
    })
    .join(', ');
}

export function mapOpenMeteo(raw: OpenMeteoResult): Location {
  const admin1 = clean(raw.admin1);
  const country = clean(raw.country);
  return {
    id: `om:${raw.id}`,
    name: raw.name,
    admin1,
    admin2: clean(raw.admin2),
    country,
    countryCode: countryCode(raw.country_code),
    latitude: raw.latitude,
    longitude: raw.longitude,
    timezone: clean(raw.timezone),
    elevation: raw.elevation ?? null,
    population: raw.population ?? null,
    displayName: label(raw.name, admin1, country),
    source: 'open-meteo',
  };
}

function coordinate(value: string | number | null | undefined): number {
  return typeof value === 'number' || clean(value) ? Number(value) : NaN;
}

export function mapNominatim(raw: NominatimResult, reverse = false): Location | null {
  const latitude = coordinate(raw.lat);
  const longitude = coordinate(raw.lon);
  if (coordinateIssues(latitude, longitude).length) return null;

  const address = raw.address;
  const admin1 = clean(address?.state) ?? clean(address?.region);
  const country = clean(address?.country);
  const locality =
    clean(address?.city) ??
    clean(address?.town) ??
    clean(address?.village) ??
    clean(address?.suburb) ??
    clean(address?.county);
  const displayParts = raw.display_name?.split(',') ?? [];
  const name =
    (reverse
      ? (locality ?? clean(raw.name))
      : (clean(raw.name) ?? clean(displayParts[0]) ?? locality)) ??
    clean(address?.postcode) ??
    'Unnamed location';
  const osmId = raw.osm_id?.toString();
  const osmType = raw.osm_type;
  const osmKey =
    osmId && /^\d+$/.test(osmId) && /^(node|way|relation)$/.test(osmType ?? '')
      ? `${osmType}:${osmId}`
      : `point:${latitude.toFixed(4)},${longitude.toFixed(4)}`;

  return {
    id: `osm:${osmKey}`,
    name,
    admin1,
    admin2: clean(address?.county) ?? clean(address?.state_district),
    country,
    countryCode: countryCode(address?.country_code),
    latitude,
    longitude,
    timezone: null,
    elevation: null,
    population: null,
    displayName:
      (reverse ? label(name, admin1, country) : label(...displayParts)) ||
      label(name, admin1, country),
    source: 'nominatim',
  };
}

export function mapCoordinates(latitude: number, longitude: number): Location {
  const name = 'Unnamed location';
  return {
    id: `coord:${latitude.toFixed(4)},${longitude.toFixed(4)}`,
    name,
    admin1: null,
    admin2: null,
    country: null,
    countryCode: null,
    latitude,
    longitude,
    timezone: null,
    elevation: null,
    population: null,
    displayName: `${Math.abs(latitude).toFixed(4)}°${latitude < 0 ? 'S' : 'N'}, ${Math.abs(longitude).toFixed(4)}°${longitude < 0 ? 'W' : 'E'}`,
    source: 'coordinates',
  };
}
