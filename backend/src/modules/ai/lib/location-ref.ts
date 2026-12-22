import { parseLocationQuery } from '../../locations/locations.parser.js';
import type { Location } from '../../locations/locations.types.js';
import type { searchLocations } from '../../locations/locations.service.js';
import { roundCoordinate } from '../../weather/lib/coordinates.js';
import type { LocationRef } from '../tools/schemas.js';
import { fail, type ResolvedLocationSummary, type ToolContext } from '../tools/types.js';
import { sanitizeUntrustedText, untrustedOrNull } from './sanitize.js';

type Place = Pick<
  Location,
  | 'name'
  | 'admin1'
  | 'admin2'
  | 'country'
  | 'countryCode'
  | 'latitude'
  | 'longitude'
  | 'timezone'
  | 'population'
  | 'displayName'
>;
type Decision =
  | 'coordinates'
  | 'user-selected'
  | 'single-match'
  | 'region-hint'
  | 'context-country'
  | 'preferred-country'
  | 'dominant-population';
type Resolution =
  | {
      status: 'resolved';
      location: ResolvedLocationSummary;
      resolvedBy: Decision;
      alternatives: ResolvedLocationSummary[];
    }
  | { status: 'ambiguous'; candidates: ResolvedLocationSummary[] }
  | { status: 'not_found' }
  | { status: 'no_default' };
type SearchMeta = { sources: string[]; cached?: boolean; stale?: boolean; hintIgnored?: boolean };
export type LocationResolution = Resolution & SearchMeta;
const aliases = new Set(['here', 'my location', 'current location', 'near me', 'me']);

export function summarizeLocation(
  place: Omit<Place, 'population' | 'admin2'>,
): ResolvedLocationSummary {
  return {
    name: sanitizeUntrustedText(place.name),
    admin1: untrustedOrNull(place.admin1),
    country: untrustedOrNull(place.country),
    countryCode:
      place.countryCode && /^[a-z]{2}$/i.test(place.countryCode)
        ? place.countryCode.toUpperCase()
        : null,
    latitude: roundCoordinate(place.latitude, 4),
    longitude: roundCoordinate(place.longitude, 4),
    timezone: place.timezone,
    displayName: sanitizeUntrustedText(place.displayName),
  };
}

function coordinatePlace(
  lat: number,
  lon: number,
  name?: string,
  timezone?: string,
  countryCode?: string,
) {
  const coordinateLabel =
    roundCoordinate(lat, 4).toFixed(4) + ', ' + roundCoordinate(lon, 4).toFixed(4);
  return summarizeLocation({
    name: name || coordinateLabel,
    displayName: name || coordinateLabel,
    latitude: lat,
    longitude: lon,
    timezone: timezone ?? null,
    countryCode: countryCode ?? null,
    admin1: null,
    country: null,
  });
}

function folded(value: string) {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function chooseLocation(
  results: Place[],
  hint: string,
  contextCountry?: string,
  preferredCountry?: string,
): Resolution & { hintIgnored?: boolean } {
  if (!results.length) return { status: 'not_found', hintIgnored: Boolean(hint) };
  const tokens = folded(hint).split(' ').filter(Boolean);
  const matching = tokens.length
    ? results.filter((item) => {
        const fields = [item.admin1, item.admin2, item.country, item.countryCode].map(
          (value) => ' ' + folded(value ?? '') + ' ',
        );
        return tokens.every((token) => fields.some((field) => field.includes(' ' + token + ' ')));
      })
    : results;
  const hintIgnored = tokens.length > 0 && matching.length === 0;
  const choices = hintIgnored ? results : matching;
  function resolved(location: Place, resolvedBy: Decision) {
    return {
      status: 'resolved' as const,
      location: summarizeLocation(location),
      resolvedBy,
      hintIgnored,
      alternatives: results
        .filter((other) => other !== location)
        .slice(0, 3)
        .map(summarizeLocation),
    };
  }
  if (results.length === 1) return resolved(results[0], 'single-match');
  if (choices.length === 1) return resolved(choices[0], 'region-hint');
  for (const [country, reason] of [
    [contextCountry, 'context-country'],
    [preferredCountry, 'preferred-country'],
  ] as const) {
    const matches = country
      ? choices.filter((item) => item.countryCode?.toUpperCase() === country.toUpperCase())
      : [];
    if (matches.length === 1) return resolved(matches[0], reason);
  }
  const top = choices[0];
  const otherPopulation = Math.max(...choices.slice(1).map((item) => item.population ?? 0));
  if (top.population && top.population >= 5 * otherPopulation)
    return resolved(top, 'dominant-population');
  return {
    status: 'ambiguous',
    candidates: choices.slice(0, 5).map(summarizeLocation),
    hintIgnored,
  };
}

export async function resolveLocationRef(
  ref: LocationRef,
  ctx: ToolContext,
  search: typeof searchLocations,
  preferredCountry?: string,
): Promise<LocationResolution> {
  if (ref.latitude !== undefined && ref.longitude !== undefined) {
    const choice = ctx.locationChoice;
    const confirmed =
      choice &&
      roundCoordinate(ref.latitude, 4) === choice.latitude &&
      roundCoordinate(ref.longitude, 4) === choice.longitude;
    return {
      status: 'resolved',
      location: confirmed ? choice : coordinatePlace(ref.latitude, ref.longitude, ref.name),
      resolvedBy: 'coordinates',
      alternatives: [],
      sources: [],
    };
  }
  const query = ref.query ?? '';
  if (aliases.has(query.toLowerCase())) {
    const place = ctx.defaultLocation;
    return place
      ? {
          status: 'resolved',
          location: coordinatePlace(
            place.latitude,
            place.longitude,
            place.name,
            place.timezone,
            place.countryCode,
          ),
          resolvedBy: 'user-selected',
          alternatives: [],
          sources: [],
        }
      : { status: 'no_default', sources: [] };
  }
  const parsed = parseLocationQuery(query);
  if (parsed.kind === 'coordinates')
    return resolveLocationRef(
      { latitude: parsed.lat, longitude: parsed.lon },
      ctx,
      search,
      preferredCountry,
    );

  const comma = query.indexOf(',');
  const name = (comma === -1 ? query : query.slice(0, comma)).trim();
  const hint = comma === -1 ? '' : query.slice(comma + 1).trim();
  ctx.signal?.throwIfAborted();
  const { data } = await search({ query: name, language: ctx.locale, limit: 10 });
  return {
    ...chooseLocation(data.results, hint, ctx.defaultLocation?.countryCode, preferredCountry),
    sources:
      data.source === 'open-meteo'
        ? ['Open-Meteo']
        : data.source === 'nominatim'
          ? ['OpenStreetMap']
          : [],
    cached: data.cached,
    stale: data.stale,
  };
}

export function locationFailure(result: Exclude<LocationResolution, { status: 'resolved' }>) {
  if (result.status === 'no_default')
    return fail('NEEDS_CLARIFICATION', 'Name a place or choose a location in the app.');
  if (result.status === 'ambiguous')
    return fail('NEEDS_CLARIFICATION', 'Multiple places match. Ask the user which one they mean.', {
      candidates: result.candidates,
    });
  return fail('LOCATION_NOT_FOUND', 'No matching location was found.', {
    hint: 'Try a more specific name or coordinates.',
  });
}

export function resolutionNotes(result: Extract<LocationResolution, { status: 'resolved' }>) {
  const notes: (string | ReturnType<typeof sanitizeUntrustedText>)[] = [];
  if (result.hintIgnored)
    notes.push('The region hint did not match. Used the unfiltered search results.');
  if (result.resolvedBy !== 'coordinates' && result.resolvedBy !== 'single-match') {
    const alternatives = result.alternatives.map((item) => item.displayName.text);
    notes.push(
      sanitizeUntrustedText(
        'Selected ' +
          result.location.displayName.text +
          ' using ' +
          result.resolvedBy.replaceAll('-', ' ') +
          (alternatives.length ? '. Other matches: ' + alternatives.join('; ') : '.'),
      ),
    );
  }
  return notes;
}
