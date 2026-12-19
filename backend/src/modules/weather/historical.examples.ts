import type { HistoricalDailyRecord, HistoricalWeatherResult } from './historical.types.js';
import { buildHistoricalStats, formatHistoricalTemperatureStats } from './lib/historical-stats.js';
import { buildHistoricalSummary } from './lib/historical-summary.js';
import { getWeekdayShort } from './lib/time.js';
import { unitsFor } from './lib/units.js';
import { getWeatherCondition } from './lib/weather-codes.js';
import { ARCHIVE_SOURCE } from './historical.schemas.js';
import { WEATHER_ATTRIBUTION } from './weather.schemas.js';

// The first three rows of the captured Colombo ERA5 fixture.
const samples = [
  [1, 33.4, 24, 28, 39.3, 27.2, 0.3, 2, 17.6, 42.1, 6, 51, 51],
  [2, 30.8, 25.1, 27.1, 37.5, 29.3, 8.7, 9, 13.8, 27, 7, 51, 63],
  [3, 32.3, 25, 27.5, 39.6, 29.3, 10, 11, 14.4, 32.4, 7, 52, 63],
] as const;
const daily = samples.map(
  ([
    day,
    temperatureMax,
    temperatureMin,
    temperatureMean,
    feelsLikeMax,
    feelsLikeMin,
    precipitationSum,
    precipitationHours,
    windSpeedMax,
    windGustsMax,
    sunriseMinute,
    sunsetMinute,
    code,
  ]): HistoricalDailyRecord => {
    const date = `2026-12-0${day}`;
    return {
      date,
      weekday: getWeekdayShort(date),
      temperatureMax,
      temperatureMin,
      temperatureMean,
      feelsLikeMax,
      feelsLikeMin,
      precipitationSum,
      rainSum: precipitationSum,
      snowfallSum: 0,
      precipitationHours,
      windSpeedMax,
      windGustsMax,
      sunrise: `${date}T06:0${sunriseMinute}`,
      sunset: `${date}T17:${sunsetMinute}`,
      daylightHours: 11.7,
      condition: getWeatherCondition(code, true),
      origin: 'archive',
      provisional: false,
    };
  },
);
const range = { startDate: '2026-12-01', endDate: '2026-12-03', days: 3 };
const units = { ...unitsFor('celsius'), snowfall: 'cm' } as const;
const stats = buildHistoricalStats(daily, { rainyDayThresholdMm: 1 });
stats.temperature = formatHistoricalTemperatureStats(stats.temperature, 'celsius');

export const historicalExample = {
  location: {
    latitude: 7,
    longitude: 80,
    requestedLatitude: 6.9271,
    requestedLongitude: 79.8612,
    elevation: 9,
    timezone: 'Asia/Colombo',
    timezoneAbbreviation: 'GMT+5:30',
    utcOffsetSeconds: 19800,
  },
  range,
  unit: 'celsius',
  units,
  daily,
  stats,
  summary: buildHistoricalSummary({ range, units, stats }),
  meta: {
    sources: [ARCHIVE_SOURCE],
    attribution: WEATHER_ATTRIBUTION,
    fetchedAt: '2026-12-19T04:05:00.000Z',
    cached: false,
    stale: false,
    containsProvisionalData: false,
  },
} satisfies HistoricalWeatherResult;
