import { z } from 'zod';

import { isValidDateString } from '../lib/time.js';
import { localMinute, numberSeries, variables } from './open-meteo-weather.js';

export const historicalDailyColumns = z.object({
  time: z.array(z.string().refine(isValidDateString).nullable()),
  weather_code: numberSeries,
  temperature_2m_max: numberSeries,
  temperature_2m_min: numberSeries,
  temperature_2m_mean: numberSeries,
  apparent_temperature_max: numberSeries,
  apparent_temperature_min: numberSeries,
  precipitation_sum: numberSeries,
  rain_sum: numberSeries,
  snowfall_sum: numberSeries,
  precipitation_hours: numberSeries,
  wind_speed_10m_max: numberSeries,
  wind_gusts_10m_max: numberSeries,
  sunrise: z.array(localMinute.nullable()).nullish(),
  sunset: z.array(localMinute.nullable()).nullish(),
  daylight_duration: numberSeries,
});

export const historicalDailyVariables = variables(historicalDailyColumns);
