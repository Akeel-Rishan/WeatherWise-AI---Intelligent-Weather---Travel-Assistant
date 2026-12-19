import { z } from 'zod';

import { openApiRegistry } from '../../docs/openapi.js';
import { recordFiltersQuery, recordParams, sanitizeText } from '../history/history.schemas.js';
import {
  historicalRecord,
  historicalResult,
  historicalStats,
  historicalUnits,
  historicalValidation,
} from '../weather/historical.schemas.js';
import { temperatureUnit, weatherLocation } from '../weather/weather.schemas.js';

const format = z.enum(['csv', 'json']).openapi({ description: 'Download file type.' });
const layout = z.enum(['data', 'report']).default('data').openapi({
  description: 'CSV daily data or a CSV with a summary preamble. Ignored for JSON.',
});
const displayText = z.string().transform(sanitizeText).pipe(z.string().max(120)).optional();

export const recordExportValidation = { params: recordParams, query: z.object({ format, layout }) };
const listFilterFields = recordFiltersQuery.shape;
export const listExportValidation = {
  query: recordFiltersQuery.safeExtend({
    q: listFilterFields.q.openapi({
      description: 'Case-insensitive literal search of place and notes.',
    }),
    unit: listFilterFields.unit.openapi({
      description: 'Restrict the export to one saved temperature unit.',
    }),
    dateFrom: listFilterFields.dateFrom.openapi({
      description: 'Inclusive first day of the overlapping date filter.',
    }),
    dateTo: listFilterFields.dateTo.openapi({
      description: 'Inclusive last day of the overlapping date filter.',
    }),
    sortBy: listFilterFields.sortBy.openapi({
      description: 'Column used to sort all matching records.',
    }),
    order: listFilterFields.order.openapi({ description: 'Ascending or descending order.' }),
    format,
  }),
};
export const explorerExportValidation = {
  query: historicalValidation.query.safeExtend({
    format,
    layout,
    name: displayText.openapi({
      description: 'Display name. Defaults to the requested coordinates.',
    }),
    admin1: displayText.openapi({ description: 'Optional first-level region name.' }),
    country: displayText.openapi({ description: 'Optional country name.' }),
  }),
};

const header = {
  schemaVersion: z.literal(1),
  generatedAt: z.iso.datetime(),
  generator: z.literal('WeatherWise AI'),
};
const recordFields = {
  source: z.object({
    sources: z.array(z.string()),
    attribution: z.string(),
    fetchedAt: z.iso.datetime(),
    containsProvisionalData: z.boolean(),
  }),
  location: weatherLocation
    .pick({ latitude: true, longitude: true, timezoneAbbreviation: true, elevation: true })
    .extend({
      name: z.string(),
      admin1: z.string().nullable(),
      country: z.string().nullable(),
      timezone: z.string().nullable(),
      utcOffsetSeconds: z.number().int().nullable(),
    }),
  range: historicalResult.shape.range,
  unit: temperatureUnit,
  units: historicalUnits,
  summary: z.string().nullable(),
  aiSummary: z.null(),
  stats: historicalStats.nullable(),
  record: z
    .object({
      id: recordParams.shape.id,
      notes: z.string().nullable(),
      createdAt: z.iso.datetime(),
      updatedAt: z.iso.datetime(),
      fetchedAt: z.iso.datetime(),
    })
    .nullable(),
};
export const jsonReportSchema = openApiRegistry.register(
  'WeatherExportReport',
  z.object({ ...header, ...recordFields, daily: z.array(historicalRecord) }),
);
export const jsonListSchema = openApiRegistry.register(
  'SavedWeatherExportList',
  z.object({
    ...header,
    filters: z.object({
      q: z.string().nullable(),
      unit: temperatureUnit.nullable(),
      dateFrom: z.iso.date().nullable(),
      dateTo: z.iso.date().nullable(),
      sortBy: recordFiltersQuery.shape.sortBy,
      order: recordFiltersQuery.shape.order,
    }),
    count: z.number().int().nonnegative(),
    records: z.array(
      z.object({ ...header, ...recordFields, integrity: z.enum(['ok', 'degraded']) }),
    ),
  }),
);
