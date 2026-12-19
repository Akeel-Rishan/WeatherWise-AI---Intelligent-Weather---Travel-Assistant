import { z } from 'zod';

import { popularLocations } from '@/config/popular-locations';
import { addDaysToDateString } from '@/lib/local-time';
import {
  historicalWeatherSchema,
  type HistoricalDailyRecord,
  type HistoricalWeatherResult,
} from '@/types/historical';

import response from './colombo.json';

export const historicalColombo = z
  .object({ success: z.literal(true), data: historicalWeatherSchema })
  .parse(response).data;
export const explorerColombo = {
  location: popularLocations[0],
  startDate: historicalColombo.range.startDate,
  endDate: historicalColombo.range.endDate,
};

export const fortyDays: HistoricalWeatherResult = {
  ...historicalColombo,
  range: {
    ...historicalColombo.range,
    endDate: addDaysToDateString(historicalColombo.range.startDate, 39),
    days: 40,
  },
  daily: Array.from({ length: 40 }, (_, index) => ({
    ...historicalColombo.daily[index % 10],
    date: addDaysToDateString(historicalColombo.range.startDate, index),
  })),
  stats: {
    ...historicalColombo.stats,
    coverage: { daysRequested: 40, daysWithData: 40, daysMissing: 0 },
  },
};

export const preliminaryHistory: HistoricalWeatherResult = {
  ...historicalColombo,
  daily: historicalColombo.daily.map((day, index) =>
    index >= 7 ? { ...day, provisional: true, origin: 'recent-model' } : day,
  ),
  stats: { ...historicalColombo.stats, provisionalDays: 3 },
  meta: { ...historicalColombo.meta, containsProvisionalData: true },
};

function missing(day: HistoricalDailyRecord): HistoricalDailyRecord {
  return {
    ...day,
    temperatureMin: null,
    temperatureMax: null,
    temperatureMean: null,
    feelsLikeMin: null,
    feelsLikeMax: null,
    precipitationSum: null,
    rainSum: null,
    snowfallSum: null,
    precipitationHours: null,
    windSpeedMax: null,
    windGustsMax: null,
    condition: { ...day.condition, code: null, label: 'Unknown', icon: 'unknown' },
  };
}

export const missingHistory: HistoricalWeatherResult = {
  ...historicalColombo,
  daily: historicalColombo.daily.map((day, index) => (index % 2 === 0 ? missing(day) : day)),
  stats: {
    ...historicalColombo.stats,
    coverage: { daysRequested: 10, daysWithData: 5, daysMissing: 5 },
  },
};

export const emptyHistory: HistoricalWeatherResult = {
  ...missingHistory,
  daily: missingHistory.daily.map(missing),
  stats: {
    ...missingHistory.stats,
    coverage: { daysRequested: 10, daysWithData: 0, daysMissing: 10 },
  },
};

export const fahrenheitHistory: HistoricalWeatherResult = {
  ...historicalColombo,
  unit: 'fahrenheit',
  units: { ...historicalColombo.units, temperature: '°F' },
  stats: {
    ...historicalColombo.stats,
    temperature: {
      min: { value: 75.2, date: '2026-12-01' },
      max: { value: 92.1, date: '2026-12-01' },
      mean: 80.7,
      meanMin: 77,
      meanMax: 86.2,
    },
  },
  daily: historicalColombo.daily.map((day) => ({
    ...day,
    temperatureMin: 75.2,
    temperatureMax: 92.1,
    temperatureMean: 80.7,
  })),
  summary: 'Temperatures ranged from 75.2°F to 92.1°F with a mean of 80.7°F.',
};

export const savedHistory = {
  id: 'f512bb89-1433-48fe-a87e-26142fdaf39e',
  location: { ...explorerColombo.location, timezone: 'Asia/Colombo' },
  ...historicalColombo.range,
  unit: historicalColombo.unit,
  units: historicalColombo.units,
  daily: historicalColombo.daily,
  notes: null,
  summary: historicalColombo.summary,
  stats: historicalColombo.stats,
  containsProvisionalData: false,
  dataSource: 'Open-Meteo',
  integrity: 'ok' as const,
  fetchedAt: historicalColombo.meta.fetchedAt,
  createdAt: historicalColombo.meta.fetchedAt,
  updatedAt: historicalColombo.meta.fetchedAt,
};
