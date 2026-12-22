import { currentTime } from '../../lib/clock.js';
import { z } from 'zod';

import { env } from '../../config/env.js';
import type { CacheStatus } from '../../lib/cache.js';
import { formatValidationIssues } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { roundCoordinate } from './lib/coordinates.js';
import { clockInTimeZone } from './lib/time.js';
import { unitsFor } from './lib/units.js';
import { fetchForecast } from './providers/open-meteo-forecast.provider.js';
import { weatherCache, type CachedForecast } from './weather.cache.js';
import {
  formatCurrent,
  formatDaily,
  formatHourly,
  mapForecast,
  nextHours,
} from './weather.mapper.js';
import { coordinatesSchema, WEATHER_ATTRIBUTION, WEATHER_SOURCE } from './weather.schemas.js';
import type {
  CurrentQuery,
  DailyQuery,
  HourlyQuery,
  OverviewQuery,
  WeatherCurrent,
  WeatherDaily,
  WeatherHourly,
  WeatherLocation,
  WeatherMeta,
  WeatherOverview,
} from './weather.types.js';

type ProjectionContext = { location: WeatherLocation; meta: WeatherMeta; forecast: CachedForecast };

function forecastKey(lat: number, lon: number) {
  return `wx:forecast:${lat.toFixed(2)}:${lon.toFixed(2)}`;
}

async function withForecast<T>(
  endpoint: 'overview' | 'current' | 'hourly' | 'forecast' | 'local-clock' | 'week-hourly',
  input: CurrentQuery,
  project: (context: ProjectionContext) => T,
): Promise<T> {
  let cacheStatus: CacheStatus = 'MISS';
  let upstreamLatencyMs: number | null = null;
  let status = 200;
  try {
    const coordinates = coordinatesSchema.safeParse({ lat: input.lat, lon: input.lon });
    if (!coordinates.success) {
      throw AppError.validation(formatValidationIssues(coordinates.error.issues, 'query'));
    }

    const lat = roundCoordinate(coordinates.data.lat, 2);
    const lon = roundCoordinate(coordinates.data.lon, 2);
    const key = forecastKey(lat, lon);
    const cached = await weatherCache.getOrSet(
      key,
      env.WEATHER_CACHE_TTL_MS,
      async () => {
        const startedAt = performance.now();
        try {
          const raw = await fetchForecast(lat, lon);
          const fetchedAt = currentTime().toISOString();
          const { forecast, misaligned } = mapForecast(raw);
          if (misaligned.length) {
            logger.warn({ series: misaligned }, 'Forecast columns have different lengths');
          }
          return { ...forecast, fetchedAt };
        } finally {
          upstreamLatencyMs = Math.round(performance.now() - startedAt);
        }
      },
      { staleIfError: true },
    );
    cacheStatus = cached.status;

    return project({
      forecast: cached.value,
      location: {
        ...cached.value.location,
        requestedLatitude: roundCoordinate(input.lat, 4),
        requestedLongitude: roundCoordinate(input.lon, 4),
      },
      meta: {
        source: WEATHER_SOURCE,
        attribution: WEATHER_ATTRIBUTION,
        fetchedAt: cached.value.fetchedAt,
        cached: cacheStatus !== 'MISS',
        stale: cacheStatus === 'STALE',
        units: unitsFor(input.unit),
      },
    });
  } catch (error) {
    status = error instanceof AppError ? error.statusCode : 500;
    throw error;
  } finally {
    logger.info(
      { endpoint, cache: cacheStatus, upstreamLatencyMs, status },
      'Weather lookup completed',
    );
  }
}

export function getLocalClock(
  lat: number,
  lon: number,
  now?: () => Date,
): Promise<ReturnType<typeof clockInTimeZone>>;
export function getLocalClock(
  lat: number,
  lon: number,
  now: () => Date,
  options: { cachedOnly: true },
): Promise<ReturnType<typeof clockInTimeZone> | undefined>;
export async function getLocalClock(
  lat: number,
  lon: number,
  now: () => Date = currentTime,
  options?: { cachedOnly: true },
) {
  if (options?.cachedOnly) {
    const cache = await weatherCache.get(
      forecastKey(roundCoordinate(lat, 2), roundCoordinate(lon, 2)),
      { allowStale: true },
    );
    return cache && clockInTimeZone(now(), cache.value.location.timezone);
  }
  return withForecast('local-clock', { lat, lon, unit: 'celsius' }, ({ location }) =>
    clockInTimeZone(now(), location.timezone),
  );
}

export function getOverview(
  input: OverviewQuery,
  { now }: { now?: Date } = {},
): Promise<WeatherOverview> {
  return withForecast('overview', input, ({ forecast, location, meta }) => ({
    location,
    current: formatCurrent(forecast.current, input.unit),
    hourly: formatHourly(
      nextHours(
        forecast.hourly,
        now
          ? new Date(now.getTime() + location.utcOffsetSeconds * 1000).toISOString().slice(0, 16)
          : forecast.current.observedAt,
        input.hours,
      ),
      input.unit,
    ),
    daily: formatDaily(forecast.daily.slice(0, input.days), input.unit),
    meta,
  }));
}

export function getCurrent(input: CurrentQuery): Promise<WeatherCurrent> {
  return withForecast('current', input, ({ forecast, location, meta }) => ({
    location,
    current: formatCurrent(forecast.current, input.unit),
    meta,
  }));
}

export async function getHourly(input: HourlyQuery): Promise<WeatherHourly> {
  const date = input.date ?? null;
  if (date !== null && !z.iso.date().safeParse(date).success) {
    throw AppError.validation([
      { path: 'date', source: 'query', message: 'Use a valid YYYY-MM-DD date' },
    ]);
  }
  return withForecast('hourly', input, ({ forecast, location, meta }) => {
    if (date === null) {
      const next = nextHours(forecast.hourly, forecast.current.observedAt, input.hours);
      return { location, date, hourly: formatHourly(next, input.unit), meta };
    }

    const first = forecast.hourly[0]?.time.slice(0, 10);
    const last = forecast.hourly.at(-1)?.time.slice(0, 10);
    if (!first || !last || date < first || date > last) {
      const message =
        first && last
          ? `Date must be between ${first} and ${last} for this location`
          : 'Hourly dates are unavailable for this location';
      throw new AppError('VALIDATION_ERROR', message, [{ path: 'date', source: 'query', message }]);
    }
    const items = forecast.hourly.filter(({ time }) => time.startsWith(`${date}T`));
    return { location, date, hourly: formatHourly(items, input.unit), meta };
  });
}

export function getDaily(input: DailyQuery): Promise<WeatherDaily> {
  return withForecast('forecast', input, ({ forecast, location, meta }) => ({
    location,
    daily: formatDaily(forecast.daily.slice(0, input.days), input.unit),
    meta,
  }));
}

export function getWeekHourly(input: Pick<CurrentQuery, 'lat' | 'lon'>) {
  return withForecast(
    'week-hourly',
    { ...input, unit: 'celsius' },
    ({ forecast, location, meta }) => {
      const hourlyByDate: Partial<Record<string, ReturnType<typeof formatHourly>>> = {};
      for (const row of formatHourly(forecast.hourly, 'celsius')) {
        const date = row.time.slice(0, 10);
        (hourlyByDate[date] ??= []).push(row);
      }
      return {
        location,
        daily: formatDaily(forecast.daily.slice(0, 7), 'celsius'),
        hourlyByDate,
        meta,
      };
    },
  );
}
