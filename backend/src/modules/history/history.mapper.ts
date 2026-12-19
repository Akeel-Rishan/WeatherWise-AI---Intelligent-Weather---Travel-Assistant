import { z } from 'zod';

import { logger } from '../../utils/logger.js';
import {
  ARCHIVE_SOURCE,
  historicalRecord,
  historicalStats,
  RECENT_SOURCE,
} from '../weather/historical.schemas.js';
import type { HistoricalWeatherResult } from '../weather/historical.types.js';
import { daysBetweenInclusive } from '../weather/lib/time.js';
import { unitsFor } from '../weather/lib/units.js';
import { WEATHER_ATTRIBUTION } from '../weather/weather.schemas.js';
import type {
  SavedRecordDetail,
  SavedRecordSummary,
  StoredRecord,
  StoredSummary,
  WeatherWrite,
} from './history.types.js';

const dailyRows = z.array(historicalRecord);

export function toDateColumn(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export function fromDateColumn(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function weatherWrite(result: HistoricalWeatherResult): WeatherWrite {
  return {
    weatherData: result.daily,
    stats: result.stats,
    summary: result.summary,
    timezone: result.location.timezone,
    containsProvisionalData: result.meta.containsProvisionalData,
    dataSource: 'Open-Meteo',
    fetchedAt: new Date(result.meta.fetchedAt),
  };
}

function warnInvalid(id: string, field: 'stats' | 'daily') {
  logger.warn({ recordId: id, field }, 'Saved weather record contains invalid JSON');
}

export function toRecordSummary(row: StoredSummary): SavedRecordSummary {
  const stats = historicalStats.safeParse(row.stats);
  if (!stats.success) warnInvalid(row.id, 'stats');
  const startDate = fromDateColumn(row.startDate);
  const endDate = fromDateColumn(row.endDate);
  return {
    id: row.id,
    location: {
      name: row.locationName,
      admin1: row.admin1,
      country: row.country,
      latitude: row.latitude,
      longitude: row.longitude,
      timezone: row.timezone,
    },
    startDate,
    endDate,
    days: daysBetweenInclusive(startDate, endDate),
    unit: row.unit === 'CELSIUS' ? 'celsius' : 'fahrenheit',
    notes: row.notes,
    summary: row.summary,
    stats: stats.success ? stats.data : null,
    containsProvisionalData: row.containsProvisionalData,
    dataSource: row.dataSource,
    fetchedAt: row.fetchedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    integrity: stats.success ? 'ok' : 'degraded',
  };
}

export function toRecordDetail(row: StoredRecord): SavedRecordDetail {
  const summary = toRecordSummary(row);
  const daily = dailyRows.safeParse(row.weatherData);
  if (!daily.success) warnInvalid(row.id, 'daily');
  return {
    ...summary,
    daily: daily.success ? daily.data : [],
    units: { ...unitsFor(summary.unit), snowfall: 'cm' },
    integrity: daily.success ? summary.integrity : 'degraded',
  };
}

export function toHistoricalResult(record: SavedRecordDetail) {
  const sources = [
    ...new Set(
      record.daily.map(({ origin }) => (origin === 'archive' ? ARCHIVE_SOURCE : RECENT_SOURCE)),
    ),
  ];
  return {
    location: record.location,
    range: { startDate: record.startDate, endDate: record.endDate, days: record.days },
    unit: record.unit,
    units: record.units,
    daily: record.daily,
    stats: record.stats,
    summary: record.summary,
    integrity: record.integrity,
    meta: {
      sources,
      attribution: WEATHER_ATTRIBUTION,
      fetchedAt: record.fetchedAt,
      containsProvisionalData: record.containsProvisionalData,
    },
  };
}
