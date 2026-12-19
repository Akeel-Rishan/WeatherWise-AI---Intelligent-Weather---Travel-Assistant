import { toHistoricalResult } from '../history/history.mapper.js';
import type { ExportRecordFilters } from '../history/history.repository.js';
import type { SavedRecordDetail } from '../history/history.types.js';
import type { HistoricalWeatherResult } from '../weather/historical.types.js';
import { ARCHIVE_SOURCE, RECENT_SOURCE } from '../weather/historical.schemas.js';

import { encodeCsv, type CsvCell } from './csv.js';
import type {
  ExportFile,
  ExportFormat,
  ExportOptions,
  ReportInput,
  ReportPlace,
} from './export.types.js';
import { buildFilename, buildListFilename } from './filename.js';
import {
  buildJsonReport,
  buildJsonSummary,
  generator,
  schemaVersion,
  serializeJson,
} from './json-report.js';

export function fromHistoricalResult(
  result: HistoricalWeatherResult,
  place: ReportPlace,
  generatedAt: Date,
): ReportInput {
  return { result, place, generatedAt };
}

export function fromSavedRecord(record: SavedRecordDetail, generatedAt: Date): ReportInput {
  const { location, range, unit, units, summary, stats, daily, meta, integrity } =
    toHistoricalResult(record);
  const { id, notes, createdAt, updatedAt, fetchedAt } = record;
  return {
    result: {
      location: {
        ...location,
        timezoneAbbreviation: null,
        utcOffsetSeconds: null,
        elevation: null,
      },
      range,
      unit,
      units,
      summary,
      stats: integrity === 'ok' ? stats : null,
      daily: integrity === 'ok' ? daily : [],
      meta: { ...meta, sources: meta.sources.length ? meta.sources : [record.dataSource] },
    },
    place: { name: location.name, admin1: location.admin1, country: location.country },
    record: { id, notes, createdAt, updatedAt, fetchedAt },
    generatedAt,
  };
}

export function dailyColumns(unit: ReportInput['result']['unit']) {
  const u = unit === 'fahrenheit' ? 'f' : 'c';
  return [
    'location_name',
    'admin1',
    'country',
    'latitude',
    'longitude',
    'timezone',
    'date',
    'weekday',
    'condition',
    `temperature_max_${u}`,
    `temperature_min_${u}`,
    `temperature_mean_${u}`,
    `feels_like_max_${u}`,
    `feels_like_min_${u}`,
    'precipitation_sum_mm',
    'rain_sum_mm',
    'snowfall_sum_cm',
    'precipitation_hours',
    'wind_speed_max_kmh',
    'wind_gusts_max_kmh',
    'sunrise',
    'sunset',
    'daylight_hours',
    'data_origin',
    'provisional',
    'data_source',
  ] as const;
}

function dailyRows({ result, place }: ReportInput) {
  const { location, daily } = result;
  return daily.map((day) => [
    place.name,
    place.admin1,
    place.country,
    location.latitude,
    location.longitude,
    location.timezone,
    day.date,
    day.weekday,
    day.condition.label,
    day.temperatureMax,
    day.temperatureMin,
    day.temperatureMean,
    day.feelsLikeMax,
    day.feelsLikeMin,
    day.precipitationSum,
    day.rainSum,
    day.snowfallSum,
    day.precipitationHours,
    day.windSpeedMax,
    day.windGustsMax,
    day.sunrise,
    day.sunset,
    day.daylightHours,
    day.origin,
    day.provisional,
    day.origin === 'archive' ? ARCHIVE_SOURCE : RECENT_SOURCE,
  ]);
}

function reportRows({ place, generatedAt, result, record }: ReportInput): CsvCell[][] {
  const { stats, range, units, location, meta } = result;
  const temp = stats?.temperature;
  const rain = stats?.precipitation;
  const withUnit = (value: number | null | undefined, unit: string) =>
    value == null ? '' : `${value} ${unit}`;
  const dated = (entry: { date: string; value: number } | null | undefined, unit: string) =>
    entry ? `${withUnit(entry.value, unit)} (${entry.date})` : '';
  const coverage = stats?.coverage;
  return [
    ['Report', 'WeatherWise AI weather report'],
    ['Generated', generatedAt.toISOString()],
    ['Location', [place.name, place.admin1, place.country].filter(Boolean).join(', ')],
    ['Coordinates', `${location.latitude}, ${location.longitude}`],
    ['Timezone', location.timezone],
    ['Date range', `${range.startDate} to ${range.endDate}`],
    ['Days', range.days],
    ['Unit', units.temperature],
    ['Data sources and attribution', [...meta.sources, meta.attribution].join(' | ')],
    ['Minimum temperature', dated(temp?.min, units.temperature)],
    ['Maximum temperature', dated(temp?.max, units.temperature)],
    ['Average temperature', withUnit(temp?.mean, units.temperature)],
    ['Total precipitation', withUnit(rain?.total, units.precipitation)],
    [
      'Rainy days',
      rain?.rainyDays == null
        ? null
        : `${rain.rainyDays} (at least ${rain.rainyDayThresholdMm} mm)`,
    ],
    ['Wettest day', dated(rain?.wettestDay, units.precipitation)],
    [
      'Days with data / missing',
      coverage ? `${coverage.daysWithData} / ${coverage.daysMissing}` : null,
    ],
    ['Preliminary days', stats?.provisionalDays],
    ['Summary', result.summary],
    ['AI summary', null],
    ...(record ? [['Notes', record.notes]] : []),
  ];
}

export const listColumns = [
  'record_id',
  'location_name',
  'admin1',
  'country',
  'latitude',
  'longitude',
  'timezone',
  'start_date',
  'end_date',
  'days',
  'unit',
  'temperature_min',
  'temperature_min_date',
  'temperature_max',
  'temperature_max_date',
  'temperature_mean',
  'precipitation_total_mm',
  'rainy_days',
  'days_with_data',
  'days_missing',
  'provisional_days',
  'contains_provisional_data',
  'summary',
  'notes',
  'data_source',
  'fetched_at',
  'created_at',
  'updated_at',
  'integrity',
] as const;

function listRow(record: SavedRecordDetail): CsvCell[] {
  const { location, integrity } = record;
  const stats = integrity === 'ok' ? record.stats : null;
  return [
    record.id,
    location.name,
    location.admin1,
    location.country,
    location.latitude,
    location.longitude,
    location.timezone,
    record.startDate,
    record.endDate,
    record.days,
    record.unit,
    stats?.temperature.min?.value,
    stats?.temperature.min?.date,
    stats?.temperature.max?.value,
    stats?.temperature.max?.date,
    stats?.temperature.mean,
    stats?.precipitation.total,
    stats?.precipitation.rainyDays,
    stats?.coverage.daysWithData,
    stats?.coverage.daysMissing,
    stats?.provisionalDays,
    record.containsProvisionalData,
    record.summary,
    record.notes,
    record.dataSource,
    record.fetchedAt,
    record.createdAt,
    record.updatedAt,
    integrity,
  ];
}

export function buildRecordExport(
  input: ReportInput,
  { format, layout = 'data' }: ExportOptions,
): ExportFile {
  const { range, unit } = input.result;
  const filename = buildFilename({ place: input.place.name, ...range, unit, format, layout });
  // Future formats (PDF, XML, Markdown) can use the same ReportInput.
  const body =
    format === 'json'
      ? serializeJson(buildJsonReport(input))
      : encodeCsv([
          ...(layout === 'report' ? [...reportRows(input), []] : []),
          dailyColumns(unit),
          ...dailyRows(input),
        ]);
  return { filename, body, count: input.record ? 1 : 0 };
}

export function buildListJson(
  records: readonly SavedRecordDetail[],
  filters: ExportRecordFilters,
  generatedAt: Date,
) {
  const { q, unit, dateFrom, dateTo, sortBy, order } = filters;
  return {
    schemaVersion,
    generatedAt: generatedAt.toISOString(),
    generator,
    filters: {
      q: q ?? null,
      unit: unit ?? null,
      dateFrom: dateFrom ?? null,
      dateTo: dateTo ?? null,
      sortBy,
      order,
    },
    count: records.length,
    records: records.map((record) => ({
      ...buildJsonSummary(fromSavedRecord(record, generatedAt)),
      integrity: record.integrity,
    })),
  };
}

export function buildListExport(
  records: readonly SavedRecordDetail[],
  filters: ExportRecordFilters,
  generatedAt: Date,
  format: ExportFormat,
): ExportFile {
  const body =
    format === 'csv'
      ? encodeCsv([listColumns, ...records.map(listRow)])
      : serializeJson(buildListJson(records, filters, generatedAt));
  return {
    body,
    filename: buildListFilename(generatedAt, records.length, format),
    count: records.length,
  };
}
