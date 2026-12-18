import { z } from 'zod';

import { env } from '../../../config/env.js';
import { fetchJson } from '../../../lib/http-client.js';
import { AppError } from '../../../utils/AppError.js';
import { logger } from '../../../utils/logger.js';
import { isLocalIso } from '../lib/time.js';

const localMinute = z.string().refine(isLocalIso);
const numberValue = z.number().nullish();
const numberSeries = z.array(z.number().nullable()).nullish();
const dayFlag = z.union([z.literal(0), z.literal(1)]).nullable();

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const current = z.object({
  time: localMinute,
  temperature_2m: numberValue,
  apparent_temperature: numberValue,
  relative_humidity_2m: numberValue,
  is_day: dayFlag.optional(),
  precipitation: numberValue,
  weather_code: numberValue,
  cloud_cover: numberValue,
  pressure_msl: numberValue,
  wind_speed_10m: numberValue,
  wind_direction_10m: numberValue,
  wind_gusts_10m: numberValue,
  visibility: numberValue,
  uv_index: numberValue,
});

const hourly = z.object({
  time: z.array(localMinute.nullable()),
  temperature_2m: numberSeries,
  apparent_temperature: numberSeries,
  relative_humidity_2m: numberSeries,
  precipitation_probability: numberSeries,
  precipitation: numberSeries,
  weather_code: numberSeries,
  cloud_cover: numberSeries,
  wind_speed_10m: numberSeries,
  wind_gusts_10m: numberSeries,
  uv_index: numberSeries,
  visibility: numberSeries,
  is_day: z.array(dayFlag).nullish(),
});

const daily = z.object({
  time: z.array(z.iso.date().nullable()),
  weather_code: numberSeries,
  temperature_2m_max: numberSeries,
  temperature_2m_min: numberSeries,
  apparent_temperature_max: numberSeries,
  apparent_temperature_min: numberSeries,
  sunrise: z.array(localMinute.nullable()).nullish(),
  sunset: z.array(localMinute.nullable()).nullish(),
  daylight_duration: numberSeries,
  uv_index_max: numberSeries,
  precipitation_sum: numberSeries,
  precipitation_probability_max: numberSeries,
  wind_speed_10m_max: numberSeries,
  wind_gusts_10m_max: numberSeries,
});

export const openMeteoForecastSchema = z.looseObject({
  error: z.literal(false).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  elevation: numberValue,
  timezone: z.string().refine(isTimeZone),
  timezone_abbreviation: z.string().nullish(),
  utc_offset_seconds: z.number().int().min(-86_400).max(86_400),
  current,
  hourly,
  daily,
});

const providerError = z.looseObject({ error: z.literal(true), reason: z.string().optional() });
const payloadSchema = z.union([providerError, openMeteoForecastSchema]);

export type OpenMeteoForecast = z.infer<typeof openMeteoForecastSchema>;

function variables(schema: z.ZodObject): string {
  return Object.keys(schema.shape)
    .filter((field) => field !== 'time')
    .join(',');
}

function safeReason(reason: string | undefined): string {
  return (reason ?? 'No reason supplied')
    .replace(/https?:\/\/\S+/gi, '[url]')
    .replace(
      /\b(?:password|authorization|api[_-]?key|token)\s*[:=]\s*(?:"[^"]*"|'[^']*'|(?:Bearer\s+)?\S+)/gi,
      '[redacted]',
    )
    .replace(/[+-]?\d+(?:\.\d+)?/g, '[number]')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .slice(0, 240);
}

export async function fetchForecast(lat: number, lon: number): Promise<OpenMeteoForecast> {
  const url = new URL(env.OPEN_METEO_FORECAST_URL);
  const parameters = {
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    timezone: 'auto',
    forecast_days: '7',
    temperature_unit: 'celsius',
    wind_speed_unit: 'kmh',
    precipitation_unit: 'mm',
    current: variables(current),
    hourly: variables(hourly),
    daily: variables(daily),
  };
  for (const [key, value] of Object.entries(parameters)) url.searchParams.set(key, value);

  const payload = await fetchJson(url, {
    schema: payloadSchema,
    acceptedStatuses: [400],
    onAttempt: () => logger.debug({ provider: 'open-meteo' }, 'Weather upstream attempt'),
  });
  if (payload.error === true) {
    logger.warn(
      { provider: 'open-meteo', reason: safeReason(payload.reason) },
      'Forecast provider rejected the request',
    );
    throw AppError.upstream();
  }
  return payload;
}
