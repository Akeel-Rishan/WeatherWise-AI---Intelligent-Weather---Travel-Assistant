import { z } from 'zod';

import { env } from '../../../config/env.js';
import { historicalDailyColumns, historicalDailyVariables } from './open-meteo-historical-daily.js';
import { localMinute, openMeteoLocation, requestOpenMeteo } from './open-meteo-weather.js';

export const recentSchema = z.looseObject({
  ...openMeteoLocation,
  current: z.object({ time: localMinute }),
  daily: historicalDailyColumns,
});

export type OpenMeteoRecent = z.infer<typeof recentSchema>;

export function fetchRecent(lat: number, lon: number, pastDays: number): Promise<OpenMeteoRecent> {
  return requestOpenMeteo(
    env.OPEN_METEO_FORECAST_URL,
    lat,
    lon,
    {
      past_days: String(pastDays),
      forecast_days: '1',
      current: 'temperature_2m',
      daily: historicalDailyVariables,
    },
    recentSchema,
    'recent',
  );
}
