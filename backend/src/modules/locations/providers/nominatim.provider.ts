import { env } from '../../../config/env.js';
import { fetchJson } from '../../../lib/http-client.js';
import { createRequestQueue } from '../../../lib/rate-limiter.js';
import { AppError } from '../../../utils/AppError.js';
import { logger } from '../../../utils/logger.js';
import { mapNominatim } from '../locations.mapper.js';
import { nominatimReversePayload, nominatimSearchPayload } from '../locations.schemas.js';
import type { Location, ReverseInput, SearchInput } from '../locations.types.js';

const schedule = createRequestQueue(1_000);
const onAttempt = () => logger.debug({ provider: 'nominatim' }, 'Geocoding upstream attempt');

function nominatimUrl(operation: 'search' | 'reverse', language: string): URL {
  const url = new URL(env.NOMINATIM_URL);
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/${operation}`;
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('accept-language', language);
  return url;
}

export async function searchNominatim({
  query,
  limit,
  language,
}: SearchInput): Promise<Location[]> {
  const url = nominatimUrl('search', language);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(limit));
  const payload = await fetchJson(url, {
    schema: nominatimSearchPayload,
    userAgent: env.NOMINATIM_USER_AGENT,
    schedule,
    onAttempt,
  });
  return payload.map((result) => mapNominatim(result)).filter((result) => result !== null);
}

export async function reverseNominatim({
  lat,
  lon,
  language,
}: ReverseInput): Promise<Location | null> {
  const url = nominatimUrl('reverse', language);
  url.searchParams.set('lat', lat.toFixed(4));
  url.searchParams.set('lon', lon.toFixed(4));
  url.searchParams.set('zoom', '10');
  const payload = await fetchJson(url, {
    schema: nominatimReversePayload,
    userAgent: env.NOMINATIM_USER_AGENT,
    acceptedStatuses: [404],
    schedule,
    onAttempt,
  });

  if (typeof payload.error === 'string') {
    if (/unable to geocode|no results?/i.test(payload.error)) return null;
    throw AppError.upstream();
  }
  return mapNominatim(payload, true);
}
