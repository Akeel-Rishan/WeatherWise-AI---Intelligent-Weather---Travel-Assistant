import type { SavedRecordDetail } from '../history/history.types.js';
import type { HistoricalWeatherResult } from '../weather/historical.types.js';

export type ExportFormat = 'csv' | 'json';
export type CsvLayout = 'data' | 'report';
export type ExportOptions = { format: ExportFormat; layout?: CsvLayout };
export type ReportPlace = Pick<SavedRecordDetail['location'], 'name' | 'admin1' | 'country'>;
export type RecordMetadata = Pick<
  SavedRecordDetail,
  'id' | 'notes' | 'createdAt' | 'updatedAt' | 'fetchedAt'
>;

type Location = HistoricalWeatherResult['location'];
type ReportResult = Pick<HistoricalWeatherResult, 'range' | 'unit' | 'units' | 'daily'> & {
  location: Pick<Location, 'latitude' | 'longitude' | 'timezoneAbbreviation' | 'elevation'> & {
    timezone: string | null;
    utcOffsetSeconds: number | null;
  };
  meta: Pick<HistoricalWeatherResult['meta'], 'fetchedAt' | 'containsProvisionalData'> & {
    sources: string[];
    attribution: string;
  };
  summary: string | null;
  stats: HistoricalWeatherResult['stats'] | null;
};

export type ReportInput = {
  result: ReportResult;
  place: ReportPlace;
  record?: RecordMetadata;
  generatedAt: Date;
};

export type ExportFile = {
  filename: string;
  body: string;
  count: number;
};
