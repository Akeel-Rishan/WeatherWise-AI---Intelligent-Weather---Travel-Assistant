import { currentTime } from '../../lib/clock.js';
import { z } from 'zod';

import { env } from '../../config/env.js';
import { openApiRegistry, successEnvelope } from '../../docs/openapi.js';
import { validateDateRange } from './lib/date-range.js';
import { isLocalIso, isValidDateString } from './lib/time.js';
import {
  coordinatesSchema,
  temperatureUnit,
  WEATHER_ATTRIBUTION,
  weatherCategory,
  weatherCondition,
  weatherLocation,
  weatherUnits,
  weatherWeekday,
} from './weather.schemas.js';

export const ARCHIVE_SOURCE = 'Open-Meteo Historical Weather API (ERA5)';
export const RECENT_SOURCE = 'Open-Meteo Forecast API (recent days)';

const dateInput = z.string().openapi({ format: 'date', example: '2026-12-01' });
const localDate = dateInput.refine(isValidDateString);
const localMinute = z.string().refine(isLocalIso).openapi({ example: '2026-12-01T06:06' });
const nullableNumber = z.number().nullable();
const count = z.number().int().nonnegative();

export const historicalRecord = openApiRegistry.register(
  'HistoricalDailyRecord',
  z.object({
    date: localDate,
    weekday: weatherWeekday,
    temperatureMax: nullableNumber,
    temperatureMin: nullableNumber,
    temperatureMean: nullableNumber,
    feelsLikeMax: nullableNumber,
    feelsLikeMin: nullableNumber,
    precipitationSum: nullableNumber,
    rainSum: nullableNumber,
    snowfallSum: nullableNumber,
    precipitationHours: nullableNumber,
    windSpeedMax: nullableNumber,
    windGustsMax: nullableNumber,
    sunrise: localMinute.nullable(),
    sunset: localMinute.nullable(),
    daylightHours: nullableNumber,
    condition: weatherCondition,
    origin: z.enum(['archive', 'recent-model']),
    provisional: z.boolean(),
  }),
);

const datedValue = openApiRegistry.register(
  'HistoricalDatedValue',
  z.object({
    value: z.number(),
    date: localDate,
  }),
);

export const historicalStats = openApiRegistry.register(
  'HistoricalStats',
  z.object({
    coverage: z.object({ daysRequested: count, daysWithData: count, daysMissing: count }),
    temperature: z.object({
      min: datedValue.nullable(),
      max: datedValue.nullable(),
      mean: nullableNumber,
      meanMax: nullableNumber,
      meanMin: nullableNumber,
    }),
    precipitation: z.object({
      total: nullableNumber,
      rainyDays: count.nullable(),
      dryDays: count.nullable(),
      rainyDayThresholdMm: z.number().nonnegative(),
      wettestDay: datedValue.nullable(),
      averagePerDay: nullableNumber,
    }),
    wind: z.object({ maxSpeed: datedValue.nullable(), maxGust: datedValue.nullable() }),
    conditions: z.array(z.object({ category: weatherCategory, days: count })),
    provisionalDays: count,
  }),
);

export const historicalUnits = openApiRegistry.register(
  'HistoricalUnits',
  weatherUnits.extend({ snowfall: z.literal('cm') }),
);
export const historicalMeta = openApiRegistry.register(
  'HistoricalMeta',
  z.object({
    sources: z.array(z.enum([ARCHIVE_SOURCE, RECENT_SOURCE])).min(1),
    attribution: z.literal(WEATHER_ATTRIBUTION),
    fetchedAt: z.iso.datetime(),
    cached: z.boolean(),
    stale: z.boolean(),
    containsProvisionalData: z.boolean(),
  }),
);
export const historicalRange = openApiRegistry.register(
  'HistoricalRange',
  z.object({
    startDate: localDate,
    endDate: localDate,
    days: count,
  }),
);
export const historicalResult = openApiRegistry.register(
  'HistoricalWeatherResult',
  z.object({
    location: weatherLocation,
    range: historicalRange,
    unit: temperatureUnit,
    units: historicalUnits,
    daily: z.array(historicalRecord),
    stats: historicalStats,
    summary: z.string(),
    meta: historicalMeta,
  }),
);
export const historicalResponse = successEnvelope(historicalResult);

const historicalQuery = coordinatesSchema.extend({
  startDate: dateInput.openapi({ description: 'First included local date.' }),
  endDate: dateInput.openapi({
    description: 'Last included local date. Today is excluded.',
    example: '2026-12-03',
  }),
  unit: temperatureUnit.default('celsius'),
});

export function historicalQueryAt(now: () => Date) {
  return historicalQuery.superRefine((range, context) => {
    const issues = validateDateRange(range, {
      minDate: env.HISTORICAL_MIN_DATE,
      maxDays: env.HISTORICAL_MAX_RANGE_DAYS,
      utcToday: now().toISOString().slice(0, 10),
    });
    for (const { path, message } of issues)
      context.addIssue({ code: 'custom', path: [path], message });
  });
}

export const historicalValidation = { query: historicalQueryAt(currentTime) };
