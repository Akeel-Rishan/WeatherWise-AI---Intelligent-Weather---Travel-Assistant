import { z } from 'zod';

import { openApiRegistry, successEnvelope } from '../../docs/openapi.js';
import { COMPASS_POINTS } from './lib/derive.js';
import { isLocalIso } from './lib/time.js';

export const WEATHER_SOURCE = 'Open-Meteo';
export const WEATHER_ATTRIBUTION = 'Weather data by Open-Meteo.com (CC BY 4.0)';

const nullableNumber = z.number().nullable();
const nullablePercentage = z.number().int().min(0).max(100).nullable();
const localMinute = z.string().refine(isLocalIso).openapi({ example: '2026-12-19T01:45' });
const localDate = z.iso.date().openapi({ example: '2026-12-19' });

export const temperatureUnit = z.enum(['celsius', 'fahrenheit']);
export const weatherWeekday = z.enum(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
export const weatherCategory = z.enum([
  'clear',
  'cloudy',
  'fog',
  'drizzle',
  'rain',
  'snow',
  'thunderstorm',
]);
export const uvLevel = openApiRegistry.register(
  'WeatherUvLevel',
  z.object({
    level: z.enum(['low', 'moderate', 'high', 'very-high', 'extreme']),
    label: z.string(),
  }),
);

export const weatherCondition = openApiRegistry.register(
  'WeatherCondition',
  z.object({
    code: nullableNumber,
    label: z.string(),
    description: z.string(),
    category: weatherCategory,
    icon: z.string().openapi({ example: 'partly-cloudy-night' }),
    isPrecipitation: z.boolean(),
    severity: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  }),
);

export const weatherUnits = openApiRegistry.register(
  'WeatherUnits',
  z.object({
    temperature: z.enum(['°C', '°F']),
    wind: z.literal('km/h'),
    precipitation: z.literal('mm'),
    pressure: z.literal('hPa'),
    visibility: z.literal('km'),
  }),
);

export const weatherMeta = openApiRegistry.register(
  'WeatherMeta',
  z.object({
    source: z.literal(WEATHER_SOURCE),
    attribution: z.literal(WEATHER_ATTRIBUTION),
    fetchedAt: z.iso.datetime(),
    cached: z.boolean(),
    stale: z.boolean(),
    units: weatherUnits,
  }),
);

export const weatherLocation = openApiRegistry.register(
  'WeatherLocation',
  z.object({
    latitude: z.number(),
    longitude: z.number(),
    requestedLatitude: z.number(),
    requestedLongitude: z.number(),
    elevation: nullableNumber,
    timezone: z.string(),
    timezoneAbbreviation: z.string().nullable(),
    utcOffsetSeconds: z.number().int(),
  }),
);

const wind = openApiRegistry.register(
  'CurrentWeatherWind',
  z.object({
    speed: nullableNumber,
    gusts: nullableNumber,
    directionDegrees: nullableNumber,
    directionCompass: z.enum(COMPASS_POINTS).nullable(),
  }),
);

export const currentWeather = openApiRegistry.register(
  'CurrentWeather',
  z.object({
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
    uvLevel: uvLevel.nullable(),
    wind,
    condition: weatherCondition,
    sunrise: localMinute.nullable(),
    sunset: localMinute.nullable(),
    daylightHours: nullableNumber,
  }),
);

export const hourlyItem = openApiRegistry.register(
  'HourlyForecastItem',
  z.object({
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
    condition: weatherCondition,
  }),
);

export const dailyItem = openApiRegistry.register(
  'DailyForecastItem',
  z.object({
    date: localDate,
    weekday: weatherWeekday,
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
    uvLevel: uvLevel.nullable(),
    sunrise: localMinute.nullable(),
    sunset: localMinute.nullable(),
    daylightHours: nullableNumber,
    condition: weatherCondition,
  }),
);

const common = { location: weatherLocation, meta: weatherMeta };

export const overviewData = openApiRegistry.register(
  'WeatherOverview',
  z.object({
    ...common,
    current: currentWeather,
    hourly: z.array(hourlyItem),
    daily: z.array(dailyItem),
  }),
);

export const currentData = openApiRegistry.register(
  'WeatherCurrent',
  z.object({ ...common, current: currentWeather }),
);

export const hourlyData = openApiRegistry.register(
  'WeatherHourly',
  z.object({ ...common, date: localDate.nullable(), hourly: z.array(hourlyItem) }),
);

export const dailyData = openApiRegistry.register(
  'WeatherForecast',
  z.object({ ...common, daily: z.array(dailyItem) }),
);

export const overviewResponse = successEnvelope(overviewData);
export const currentResponse = successEnvelope(currentData);
export const hourlyResponse = successEnvelope(hourlyData);
export const dailyResponse = successEnvelope(dailyData);

function numericInput(value: unknown) {
  return typeof value === 'number' || (typeof value === 'string' && value.trim())
    ? value
    : undefined;
}

export const coordinatesSchema = z.object({
  lat: z.preprocess(numericInput, z.coerce.number().min(-90).max(90)).openapi({ example: 6.9271 }),
  lon: z
    .preprocess(numericInput, z.coerce.number().min(-180).max(180))
    .openapi({ example: 79.8612 }),
});

const sharedQuery = coordinatesSchema.extend({ unit: temperatureUnit.default('celsius') });
const days = z.preprocess(numericInput, z.coerce.number().int().min(1).max(7)).default(5);
const hours = z.preprocess(numericInput, z.coerce.number().int().min(1).max(48)).default(24);

export const currentValidation = { query: sharedQuery };
export const overviewValidation = { query: sharedQuery.extend({ days, hours }) };
export const hourlyValidation = {
  query: sharedQuery.extend({
    hours,
    date: localDate
      .optional()
      .openapi({ description: "Local forecast date. When set, returns that day's hours." }),
  }),
};
export const dailyValidation = { query: sharedQuery.extend({ days }) };
