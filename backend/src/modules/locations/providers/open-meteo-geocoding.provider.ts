import { env } from '../../../config/env.js';
import { fetchJson } from '../../../lib/http-client.js';
import { logger } from '../../../utils/logger.js';
import { mapOpenMeteo } from '../locations.mapper.js';
import { openMeteoPayload } from '../locations.schemas.js';
import type { SearchInput } from '../locations.types.js';

export async function searchOpenMeteo({ query, limit, language }: SearchInput) {
  const url = new URL(env.OPEN_METEO_GEOCODING_URL);
  url.searchParams.set('name', query);
  url.searchParams.set('count', String(limit));
  url.searchParams.set('language', language);
  url.searchParams.set('format', 'json');

  const payload = await fetchJson(url, {
    schema: openMeteoPayload,
    onAttempt: () => logger.debug({ provider: 'open-meteo' }, 'Geocoding upstream attempt'),
  });
  return (payload.results ?? []).map(mapOpenMeteo);
}
