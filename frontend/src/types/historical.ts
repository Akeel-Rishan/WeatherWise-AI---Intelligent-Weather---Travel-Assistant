import { z } from 'zod';

import { parseLocalIso } from '@/lib/local-time';

import {
  dailyForecastItemSchema,
  weatherConditionSchema,
  weatherLocationSchema,
  weatherUnitsSchema,
} from './weather';

export const historicalUnitSchema = z.enum(['celsius', 'fahrenheit']);
export const historicalUnitsSchema = weatherUnitsSchema.extend({ snowfall: z.literal('cm') });
const nullable = z.number().nullable();
const count = z.number().int().nonnegative();
const date = z.iso.date();
const localMinute = z
  .string()
  .refine((value) => parseLocalIso(value) !== null)
  .nullable();
const datedValue = z.object({ date, value: z.number() }).nullable();

export const historicalDailySchema = z.object({
  date,
  weekday: dailyForecastItemSchema.shape.weekday,
  temperatureMax: nullable,
  temperatureMin: nullable,
  temperatureMean: nullable,
  feelsLikeMax: nullable,
  feelsLikeMin: nullable,
  precipitationSum: nullable,
  rainSum: nullable,
  snowfallSum: nullable,
  precipitationHours: nullable,
  windSpeedMax: nullable,
  windGustsMax: nullable,
  sunrise: localMinute,
  sunset: localMinute,
  daylightHours: nullable,
  condition: weatherConditionSchema,
  origin: z.enum(['archive', 'recent-model']),
  provisional: z.boolean(),
});

export const historicalStatsSchema = z.object({
  coverage: z.object({ daysRequested: count, daysWithData: count, daysMissing: count }),
  temperature: z.object({
    min: datedValue,
    max: datedValue,
    mean: nullable,
    meanMax: nullable,
    meanMin: nullable,
  }),
  precipitation: z.object({
    total: nullable,
    rainyDays: count.nullable(),
    dryDays: count.nullable(),
    rainyDayThresholdMm: z.number().nonnegative(),
    wettestDay: datedValue,
    averagePerDay: nullable,
  }),
  wind: z.object({ maxSpeed: datedValue, maxGust: datedValue }),
  conditions: z.array(z.object({ category: weatherConditionSchema.shape.category, days: count })),
  provisionalDays: count,
});

export const historicalRangeSchema = z.object({ startDate: date, endDate: date, days: count });
export const historicalWeatherSchema = z.object({
  location: weatherLocationSchema,
  range: historicalRangeSchema,
  unit: historicalUnitSchema,
  units: historicalUnitsSchema,
  daily: z.array(historicalDailySchema),
  stats: historicalStatsSchema,
  summary: z.string(),
  meta: z.object({
    sources: z.array(z.string()).min(1),
    attribution: z.string(),
    fetchedAt: z.iso.datetime(),
    cached: z.boolean(),
    stale: z.boolean(),
    containsProvisionalData: z.boolean(),
  }),
});
export type HistoricalWeatherResult = z.infer<typeof historicalWeatherSchema>;
export type HistoricalDailyRecord = z.infer<typeof historicalDailySchema>;
export type HistoricalUnits = z.infer<typeof historicalUnitsSchema>;
