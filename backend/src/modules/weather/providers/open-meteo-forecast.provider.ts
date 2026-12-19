import { z } from 'zod';

import { env } from '../../../config/env.js';
import {
  localMinute,
  numberSeries,
  numberValue,
  openMeteoLocation,
  requestOpenMeteo,
  variables,
} from './open-meteo-weather.js';

const dayFlag = z.union([z.literal(0), z.literal(1)]).nullable();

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
  ...openMeteoLocation,
  current,
  hourly,
  daily,
});

export type OpenMeteoForecast = z.infer<typeof openMeteoForecastSchema>;

export function fetchForecast(lat: number, lon: number): Promise<OpenMeteoForecast> {
  return requestOpenMeteo(
    env.OPEN_METEO_FORECAST_URL,
    lat,
    lon,
    {
      forecast_days: '7',
      current: variables(current),
      hourly: variables(hourly),
      daily: variables(daily),
    },
    openMeteoForecastSchema,
    'forecast',
  );
}
