import { z } from 'zod';

import { env } from '../../../config/env.js';
import type { DateRange } from '../lib/date-range.js';
import { historicalDailyColumns, historicalDailyVariables } from './open-meteo-historical-daily.js';
import { openMeteoLocation, requestOpenMeteo } from './open-meteo-weather.js';

export const archiveSchema = z.looseObject({
  ...openMeteoLocation,
  daily: historicalDailyColumns,
});

export type OpenMeteoArchive = z.infer<typeof archiveSchema>;

export function fetchArchive(
  lat: number,
  lon: number,
  range: DateRange,
): Promise<OpenMeteoArchive> {
  return requestOpenMeteo(
    env.OPEN_METEO_ARCHIVE_URL,
    lat,
    lon,
    {
      start_date: range.startDate,
      end_date: range.endDate,
      models: 'era5',
      daily: historicalDailyVariables,
    },
    archiveSchema,
    'archive',
  );
}
