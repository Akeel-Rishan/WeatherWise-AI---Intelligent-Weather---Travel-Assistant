import type { HistoricalDailyRecord } from './historical.types.js';
import type { DateRange } from './lib/date-range.js';
import { getDaylightHours } from './lib/derive.js';
import { hasWeatherData } from './lib/historical-stats.js';
import { addDays, daysBetweenInclusive, getWeekdayShort } from './lib/time.js';
import { convertTemperature } from './lib/units.js';
import { getWeatherCondition } from './lib/weather-codes.js';
import type { OpenMeteoArchive } from './providers/open-meteo-archive.provider.js';
import type { TemperatureUnit } from './weather.types.js';

type Origin = HistoricalDailyRecord['origin'];
type Columns = OpenMeteoArchive['daily'];

function recordFor(date: string, origin: Origin, raw?: Columns, index = 0): HistoricalDailyRecord {
  return {
    date,
    weekday: getWeekdayShort(date),
    temperatureMax: raw?.temperature_2m_max?.[index] ?? null,
    temperatureMin: raw?.temperature_2m_min?.[index] ?? null,
    temperatureMean: raw?.temperature_2m_mean?.[index] ?? null,
    feelsLikeMax: raw?.apparent_temperature_max?.[index] ?? null,
    feelsLikeMin: raw?.apparent_temperature_min?.[index] ?? null,
    precipitationSum: raw?.precipitation_sum?.[index] ?? null,
    rainSum: raw?.rain_sum?.[index] ?? null,
    snowfallSum: raw?.snowfall_sum?.[index] ?? null,
    precipitationHours: raw?.precipitation_hours?.[index] ?? null,
    windSpeedMax: raw?.wind_speed_10m_max?.[index] ?? null,
    windGustsMax: raw?.wind_gusts_10m_max?.[index] ?? null,
    sunrise: raw?.sunrise?.[index] ?? null,
    sunset: raw?.sunset?.[index] ?? null,
    daylightHours: getDaylightHours(raw?.daylight_duration?.[index]),
    condition: getWeatherCondition(raw?.weather_code?.[index] ?? null, true),
    origin,
    provisional: origin === 'recent-model',
  };
}

export function mapHistoricalRows(raw: Columns | undefined, origin: Origin) {
  const records = new Map<string, HistoricalDailyRecord>();
  raw?.time.forEach((date, index) => {
    if (date !== null && !records.has(date)) records.set(date, recordFor(date, origin, raw, index));
  });
  return records;
}

export function mergeHistoricalRows(
  range: DateRange,
  cutoff: string,
  archive: Columns | undefined,
  recent: Columns | undefined,
): HistoricalDailyRecord[] {
  const archiveRows = mapHistoricalRows(archive, 'archive');
  const recentRows = mapHistoricalRows(recent, 'recent-model');
  return Array.from(
    { length: daysBetweenInclusive(range.startDate, range.endDate) },
    (_, index) => {
      const date = addDays(range.startDate, index);
      if (date > cutoff) return recentRows.get(date) ?? recordFor(date, 'recent-model');
      const archived = archiveRows.get(date) ?? recordFor(date, 'archive');
      const provisional = recentRows.get(date);
      if (
        date === cutoff &&
        !hasWeatherData(archived) &&
        provisional &&
        hasWeatherData(provisional)
      ) {
        return provisional;
      }
      return archived;
    },
  );
}

export function formatHistoricalDaily(
  daily: HistoricalDailyRecord[],
  unit: TemperatureUnit,
): HistoricalDailyRecord[] {
  return daily.map((record) => ({
    ...record,
    temperatureMax: convertTemperature(record.temperatureMax, unit),
    temperatureMin: convertTemperature(record.temperatureMin, unit),
    temperatureMean: convertTemperature(record.temperatureMean, unit),
    feelsLikeMax: convertTemperature(record.feelsLikeMax, unit),
    feelsLikeMin: convertTemperature(record.feelsLikeMin, unit),
  }));
}
