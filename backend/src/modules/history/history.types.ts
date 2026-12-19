import type { z } from 'zod';

import type { HistoricalWeatherResult } from '../weather/historical.types.js';
import type {
  createRecordBody,
  listRecordsQuery,
  patchRecordBody,
  recordDetail,
  recordSummary,
  recordsPage,
} from './history.schemas.js';

export type CreateRecordInput = z.input<typeof createRecordBody>;
export type PatchRecordInput = z.input<typeof patchRecordBody>;
export type ListRecordsInput = z.input<typeof listRecordsQuery>;
export type ListRecordsQuery = z.output<typeof listRecordsQuery>;
export type SavedRecordSummary = z.output<typeof recordSummary>;
export type SavedRecordDetail = z.output<typeof recordDetail>;
export type SavedRecordsPage = z.output<typeof recordsPage>;

export type StoredQuery = {
  latitude: number;
  longitude: number;
  startDate: Date;
  endDate: Date;
  unit: 'CELSIUS' | 'FAHRENHEIT';
};

export type StoredMetadata = {
  locationName: string;
  admin1: string | null;
  country: string | null;
  notes: string | null;
};

type StoredWeather = {
  summary: string | null;
  timezone: string | null;
  containsProvisionalData: boolean;
  dataSource: string;
  fetchedAt: Date;
};

export type StoredSummary = StoredQuery &
  StoredMetadata &
  StoredWeather & {
    id: string;
    stats: unknown;
    createdAt: Date;
    updatedAt: Date;
  };

export type StoredRecord = StoredSummary & { weatherData: unknown };

export type WeatherWrite = StoredWeather & {
  weatherData: HistoricalWeatherResult['daily'];
  stats: HistoricalWeatherResult['stats'];
};

export type RecordWrite = StoredQuery & StoredMetadata & WeatherWrite;
