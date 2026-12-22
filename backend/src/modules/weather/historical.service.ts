import { currentTime } from '../../lib/clock.js';
import { env } from '../../config/env.js';
import { type Cache, type CacheStatus, LruTtlCache } from '../../lib/cache.js';
import { formatValidationIssues } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { formatHistoricalDaily, mergeHistoricalRows } from './historical.mapper.js';
import { ARCHIVE_SOURCE, historicalQueryAt, RECENT_SOURCE } from './historical.schemas.js';
import type { HistoricalQuery, HistoricalWeatherResult } from './historical.types.js';
import { roundCoordinate } from './lib/coordinates.js';
import { splitDateRange, validateCompletedDays } from './lib/date-range.js';
import {
  buildHistoricalStats,
  formatHistoricalTemperatureStats,
  hasWeatherData,
} from './lib/historical-stats.js';
import { buildHistoricalSummary } from './lib/historical-summary.js';
import { addDays, daysBetweenInclusive } from './lib/time.js';
import { unitsFor } from './lib/units.js';
import { fetchArchive } from './providers/open-meteo-archive.provider.js';
import { fetchRecent } from './providers/open-meteo-recent.provider.js';
import { mapWeatherGrid } from './weather.mapper.js';
import { WEATHER_ATTRIBUTION } from './weather.schemas.js';

export { buildHistoricalStats, buildHistoricalSummary };
export type { HistoricalWeatherResult } from './historical.types.js';

type Sources = HistoricalWeatherResult['meta']['sources'];
type HistoricalBundle = {
  location: ReturnType<typeof mapWeatherGrid>;
  daily: HistoricalWeatherResult['daily'];
  sources: Sources;
  fetchedAt: string;
  ttlMs: number;
};

export const historicalCache: Cache<HistoricalBundle> = new LruTtlCache(
  env.HISTORICAL_CACHE_MAX_ENTRIES,
  env.HISTORICAL_STALE_MAX_MS,
);

type HistoricalOptions = { forceRefresh?: boolean; staleIfError?: boolean; now?: () => Date };

export async function getHistorical(
  input: HistoricalQuery,
  options: HistoricalOptions | (() => Date) = {},
): Promise<HistoricalWeatherResult> {
  const {
    forceRefresh = false,
    staleIfError = true,
    now = currentTime,
  } = typeof options === 'function' ? { now: options } : options;
  const requestedAt = now();
  const utcToday = requestedAt.toISOString().slice(0, 10);
  let status = 200;
  let cache: CacheStatus = 'MISS';
  let days: number | null = null;
  let upstreamLatencyMs: number | null = null;
  let sources: Sources = [];
  try {
    const validation = historicalQueryAt(() => requestedAt).safeParse(input);
    if (!validation.success) {
      throw AppError.validation(formatValidationIssues(validation.error.issues, 'query'));
    }
    const { lat, lon, startDate, endDate, unit } = validation.data;
    days = daysBetweenInclusive(startDate, endDate);
    const range = { startDate, endDate, days };
    const roundedLat = roundCoordinate(lat, 2);
    const roundedLon = roundCoordinate(lon, 2);
    const key = `wx:hist:${roundedLat.toFixed(2)}:${roundedLon.toFixed(2)}:${startDate}:${endDate}`;
    const cutoff = addDays(utcToday, -env.HISTORICAL_ARCHIVE_LAG_DAYS);
    const parts = splitDateRange(range, cutoff);
    // A one-day lag can put UTC yesterday on or after local today west of UTC.
    const needsRecent = parts.recent !== null || endDate >= addDays(utcToday, -1);
    const recentStart = parts.archive?.endDate ?? parts.recent?.startDate ?? startDate;
    const pastDays = Math.max(1, Math.min(92, daysBetweenInclusive(recentStart, utcToday)));

    async function loadBundle(): Promise<HistoricalBundle> {
      const startedAt = performance.now();
      try {
        const [archive, recent] = await Promise.all([
          parts.archive && fetchArchive(roundedLat, roundedLon, parts.archive),
          needsRecent ? fetchRecent(roundedLat, roundedLon, pastDays) : null,
        ]);
        const fetchedAt = now().toISOString();
        if (recent) {
          const issue = validateCompletedDays(endDate, recent.current.time.slice(0, 10));
          if (issue) {
            throw new AppError('VALIDATION_ERROR', issue.message, [{ ...issue, source: 'query' }]);
          }
        }
        const grid = archive ?? recent;
        if (!grid) throw AppError.upstream();
        const daily = mergeHistoricalRows(range, cutoff, archive?.daily, recent?.daily);
        const usesRecent = parts.recent !== null || daily.some((day) => day.provisional);
        const bundleSources: Sources = [];
        if (archive) bundleSources.push(ARCHIVE_SOURCE);
        if (usesRecent) bundleSources.push(RECENT_SOURCE);
        const ttlMs = daily.some(hasWeatherData)
          ? usesRecent
            ? env.HISTORICAL_RECENT_CACHE_TTL_MS
            : env.HISTORICAL_CACHE_TTL_MS
          : 0;
        logger.debug(
          { endpoint: 'historical', days, ttlMs, sources: bundleSources },
          'Historical cache lifetime selected',
        );
        return {
          location: mapWeatherGrid(grid),
          daily,
          sources: bundleSources,
          fetchedAt,
          ttlMs,
        };
      } finally {
        upstreamLatencyMs = Math.round(performance.now() - startedAt);
      }
    }

    let bundle: HistoricalBundle;
    if (forceRefresh) {
      bundle = await loadBundle();
      await historicalCache.set(key, bundle, bundle.ttlMs);
    } else {
      const match = await historicalCache.getOrSet(key, (value) => value.ttlMs, loadBundle, {
        staleIfError,
      });
      cache = match.status;
      bundle = match.value;
    }
    sources = [...bundle.sources];
    const units = { ...unitsFor(unit), snowfall: 'cm' } as const;
    const stats = buildHistoricalStats(bundle.daily, {
      rainyDayThresholdMm: env.RAINY_DAY_THRESHOLD_MM,
    });
    stats.temperature = formatHistoricalTemperatureStats(stats.temperature, unit);
    return {
      location: {
        ...bundle.location,
        requestedLatitude: roundCoordinate(lat, 4),
        requestedLongitude: roundCoordinate(lon, 4),
      },
      range,
      unit,
      units,
      daily: formatHistoricalDaily(bundle.daily, unit),
      stats,
      summary: buildHistoricalSummary({ range, units, stats }),
      meta: {
        sources,
        attribution: WEATHER_ATTRIBUTION,
        fetchedAt: bundle.fetchedAt,
        cached: cache !== 'MISS',
        stale: cache === 'STALE',
        containsProvisionalData: stats.provisionalDays > 0,
      },
    };
  } catch (error) {
    status = error instanceof AppError ? error.statusCode : 500;
    throw error;
  } finally {
    logger.info(
      { endpoint: 'historical', cache, days, sources, upstreamLatencyMs, status },
      'Historical weather lookup completed',
    );
  }
}
