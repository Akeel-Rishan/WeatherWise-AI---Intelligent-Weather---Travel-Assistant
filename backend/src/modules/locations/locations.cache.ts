import { env } from '../../config/env.js';
import { LruTtlCache, type Cache } from '../../lib/cache.js';
import type { LocationMatches } from './locations.types.js';

const STALE_TTL = 7 * 86_400_000;

export const locationCache: Cache<LocationMatches> = new LruTtlCache(
  env.GEOCODE_CACHE_MAX_ENTRIES,
  STALE_TTL,
);
