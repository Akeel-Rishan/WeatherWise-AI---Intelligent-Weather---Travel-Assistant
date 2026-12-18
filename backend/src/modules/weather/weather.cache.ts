import { env } from '../../config/env.js';
import { LruTtlCache, type Cache } from '../../lib/cache.js';
import type { ForecastBundle } from './weather.types.js';

export type CachedForecast = ForecastBundle & { fetchedAt: string };

export const weatherCache: Cache<CachedForecast> = new LruTtlCache(
  env.WEATHER_CACHE_MAX_ENTRIES,
  env.WEATHER_STALE_MAX_MS,
);
