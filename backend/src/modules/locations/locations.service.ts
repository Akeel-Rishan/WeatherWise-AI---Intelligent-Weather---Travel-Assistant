import { env } from '../../config/env.js';
import type { CacheStatus } from '../../lib/cache.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { locationCache as cache } from './locations.cache.js';
import { mapCoordinates } from './locations.mapper.js';
import {
  coordinateIssues,
  normalizeLocationQuery,
  parseLocationQuery,
} from './locations.parser.js';
import type {
  Location,
  LocationMatches,
  LocationReverse,
  LocationSearch,
  ReverseInput,
  SearchInput,
} from './locations.types.js';
import { reverseNominatim, searchNominatim } from './providers/nominatim.provider.js';
import { searchOpenMeteo } from './providers/open-meteo-geocoding.provider.js';

const NEGATIVE_TTL = 5 * 60_000;
const negativeLifetime = { ttlMs: NEGATIVE_TTL, staleTtlMs: 0 };

type Matches = LocationMatches;
type Resolution<T> = { data: T; cacheStatus: CacheStatus };

function sameArea(left: Location, right: Location): boolean {
  const sameCountry =
    left.countryCode && right.countryCode
      ? left.countryCode === right.countryCode
      : left.country?.toLowerCase() === right.country?.toLowerCase();
  return (
    left.name.toLowerCase() === right.name.toLowerCase() &&
    left.admin1?.toLowerCase() === right.admin1?.toLowerCase() &&
    sameCountry &&
    Math.abs(left.latitude - right.latitude) <= 0.05 &&
    Math.abs(left.longitude - right.longitude) <= 0.05
  );
}

function roundCoordinate(value: number): number {
  return Number(value.toFixed(4)) || 0;
}

function dedupe(results: Location[]): Location[] {
  const unique: Location[] = [];
  for (const location of results) {
    const match = unique.findIndex((entry) => sameArea(entry, location));
    if (match === -1) unique.push(location);
    else if ((location.population ?? -1) > (unique[match].population ?? -1))
      unique[match] = location;
  }
  return unique;
}

function matches(results: Location[], limit: number): Matches {
  const selected = dedupe(results).slice(0, limit);
  return { results: selected, source: selected[0]?.source ?? 'none' };
}

async function searchText(input: SearchInput): Promise<Matches> {
  const useFallback =
    env.ENABLE_NOMINATIM_FALLBACK && !input.autocomplete && input.query.length >= 3;
  try {
    const primary = matches(await searchOpenMeteo(input), input.limit);
    if (primary.results.length || !useFallback) return primary;
  } catch (error) {
    if (
      !useFallback ||
      !(error instanceof AppError) ||
      (error.code !== 'UPSTREAM_ERROR' && error.code !== 'UPSTREAM_TIMEOUT')
    ) {
      throw error;
    }
  }
  return matches(await searchNominatim(input), input.limit);
}

function logResolution(
  provider: Matches['source'],
  cacheStatus: CacheStatus,
  startedAt: number,
  resultCount: number,
) {
  logger.info(
    {
      provider,
      cache: cacheStatus,
      latencyMs: Math.round(performance.now() - startedAt),
      resultCount,
    },
    'Location lookup resolved',
  );
}

async function resolveCoordinates(input: ReverseInput): Promise<Resolution<LocationReverse>> {
  const issues = coordinateIssues(input.lat, input.lon);
  if (issues.length) throw AppError.validation(issues);

  const lat = roundCoordinate(input.lat);
  const lon = roundCoordinate(input.lon);
  const language = input.language.toLowerCase();
  const key = `geo:reverse:${language}:${lat.toFixed(4)}:${lon.toFixed(4)}`;
  const fallback = mapCoordinates(lat, lon);

  try {
    const { value, status } = await cache.getOrSet(
      key,
      (entry) => (entry.source === 'coordinates' ? negativeLifetime : env.GEOCODE_CACHE_TTL_MS),
      async () => {
        const location = (await reverseNominatim({ lat, lon, language })) ?? fallback;
        return { results: [location], source: location.source };
      },
    );
    return {
      data: { location: value.results[0] ?? fallback, cached: status !== 'MISS' },
      cacheStatus: status,
    };
  } catch {
    return { data: { location: fallback, cached: false }, cacheStatus: 'MISS' };
  }
}

export async function reverseGeocode(input: ReverseInput): Promise<Resolution<LocationReverse>> {
  const startedAt = performance.now();
  const outcome = await resolveCoordinates(input);
  logResolution(outcome.data.location.source, outcome.cacheStatus, startedAt, 1);
  return outcome;
}

export async function searchLocations(input: SearchInput): Promise<Resolution<LocationSearch>> {
  const startedAt = performance.now();
  const query = normalizeLocationQuery(input.query);
  const parsed = parseLocationQuery(query);
  const language = input.language.toLowerCase();
  let value: Matches;
  let status: CacheStatus;

  if (parsed.kind === 'coordinates') {
    const outcome = input.autocomplete
      ? {
          data: {
            location: mapCoordinates(roundCoordinate(parsed.lat), roundCoordinate(parsed.lon)),
            cached: false,
          },
          cacheStatus: 'MISS' as const,
        }
      : await resolveCoordinates({ lat: parsed.lat, lon: parsed.lon, language });
    value = { results: [outcome.data.location], source: outcome.data.location.source };
    status = outcome.cacheStatus;
  } else {
    const namespace = input.autocomplete ? 'autocomplete' : 'search';
    const key = `geo:${namespace}:${language}:${input.limit}:${parsed.query.toLowerCase()}`;
    const entry = await cache.getOrSet(
      key,
      (entry) => (entry.results.length ? env.GEOCODE_CACHE_TTL_MS : negativeLifetime),
      () => searchText({ ...input, query: parsed.query, language }),
      { staleIfError: true },
    );
    ({ value, status } = entry);
  }

  logResolution(value.source, status, startedAt, value.results.length);
  return {
    data: {
      query,
      ...value,
      count: value.results.length,
      cached: status !== 'MISS',
      stale: status === 'STALE',
    },
    cacheStatus: status,
  };
}
