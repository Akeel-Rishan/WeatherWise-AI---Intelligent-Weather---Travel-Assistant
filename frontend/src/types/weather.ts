import { z } from 'zod';

import { parseLocalIso } from '@/lib/local-time';

const nullableNumber = z.number().nullable();
const nullablePercentage = z.number().int().min(0).max(100).nullable();
const localMinute = z.string().refine((value) => parseLocalIso(value) !== null);
const timeZone = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
});

export const compassPoints = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;
export const uvLevels = ['low', 'moderate', 'high', 'very-high', 'extreme'] as const;
const uvLevelSchema = z.object({ level: z.enum(uvLevels), label: z.string() });

export const weatherConditionSchema = z.object({
  code: nullableNumber,
  label: z.string(),
  description: z.string(),
  category: z.enum(['clear', 'cloudy', 'fog', 'drizzle', 'rain', 'snow', 'thunderstorm']),
  icon: z.string(),
  isPrecipitation: z.boolean(),
  severity: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
});

export const weatherLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  requestedLatitude: z.number().min(-90).max(90),
  requestedLongitude: z.number().min(-180).max(180),
  elevation: nullableNumber,
  timezone: timeZone,
  timezoneAbbreviation: z.string().nullable(),
  utcOffsetSeconds: z.number().int(),
});

export const weatherUnitsSchema = z.object({
  temperature: z.enum(['°C', '°F']),
  wind: z.literal('km/h'),
  precipitation: z.literal('mm'),
  pressure: z.literal('hPa'),
  visibility: z.literal('km'),
});

export const weatherMetaSchema = z.object({
  source: z.literal('Open-Meteo'),
  attribution: z.literal('Weather data by Open-Meteo.com (CC BY 4.0)'),
  fetchedAt: z.iso.datetime(),
  cached: z.boolean(),
  stale: z.boolean(),
  units: weatherUnitsSchema,
});

export const currentWeatherSchema = z.object({
  observedAt: localMinute,
  observedAtUtc: z.iso.datetime(),
  isDay: z.boolean().nullable(),
  temperature: nullableNumber,
  feelsLike: nullableNumber,
  humidity: nullablePercentage,
  precipitation: nullableNumber,
  precipitationProbability: nullablePercentage,
  cloudCover: nullablePercentage,
  pressure: nullableNumber,
  visibilityKm: nullableNumber,
  uvIndex: nullableNumber,
  uvLevel: uvLevelSchema.nullable(),
  wind: z.object({
    speed: nullableNumber,
    gusts: nullableNumber,
    directionDegrees: nullableNumber,
    directionCompass: z.enum(compassPoints).nullable(),
  }),
  condition: weatherConditionSchema,
  sunrise: localMinute.nullable(),
  sunset: localMinute.nullable(),
  daylightHours: nullableNumber,
});

export const hourlyForecastItemSchema = z.object({
  time: localMinute,
  isDay: z.boolean().nullable(),
  temperature: nullableNumber,
  feelsLike: nullableNumber,
  humidity: nullablePercentage,
  precipitationProbability: nullablePercentage,
  precipitation: nullableNumber,
  cloudCover: nullablePercentage,
  windSpeed: nullableNumber,
  windGusts: nullableNumber,
  uvIndex: nullableNumber,
  visibilityKm: nullableNumber,
  condition: weatherConditionSchema,
});

export const dailyForecastItemSchema = z.object({
  date: z.iso.date(),
  weekday: z.enum(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']),
  isToday: z.boolean(),
  temperatureMax: nullableNumber,
  temperatureMin: nullableNumber,
  feelsLikeMax: nullableNumber,
  feelsLikeMin: nullableNumber,
  precipitationSum: nullableNumber,
  precipitationProbabilityMax: nullablePercentage,
  windSpeedMax: nullableNumber,
  windGustsMax: nullableNumber,
  uvIndexMax: nullableNumber,
  uvLevel: uvLevelSchema.nullable(),
  sunrise: localMinute.nullable(),
  sunset: localMinute.nullable(),
  daylightHours: nullableNumber,
  condition: weatherConditionSchema,
});

// apiFetch validates the shared envelope around this payload.
export const weatherOverviewSchema = z.object({
  location: weatherLocationSchema,
  current: currentWeatherSchema,
  hourly: z.array(hourlyForecastItemSchema),
  daily: z.array(dailyForecastItemSchema),
  meta: weatherMetaSchema,
});

export const hourlyWeatherSchema = z.object({
  location: weatherLocationSchema,
  date: z.iso.date().nullable(),
  hourly: z.array(hourlyForecastItemSchema),
  meta: weatherMetaSchema,
});

export type WeatherCondition = z.infer<typeof weatherConditionSchema>;
export type WeatherLocation = z.infer<typeof weatherLocationSchema>;
export type WeatherUnits = z.infer<typeof weatherUnitsSchema>;
export type WeatherMeta = z.infer<typeof weatherMetaSchema>;
export type CurrentWeather = z.infer<typeof currentWeatherSchema>;
export type HourlyForecastItem = z.infer<typeof hourlyForecastItemSchema>;
export type DailyForecastItem = z.infer<typeof dailyForecastItemSchema>;
export type WeatherOverview = z.infer<typeof weatherOverviewSchema>;
export type HourlyWeather = z.infer<typeof hourlyWeatherSchema>;
