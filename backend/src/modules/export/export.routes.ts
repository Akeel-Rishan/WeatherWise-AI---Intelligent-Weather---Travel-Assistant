import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

import { API_PREFIX } from '../../config/constants.js';
import { env } from '../../config/env.js';
import { commonErrors, errorEnvelope, jsonResponse, openApiRegistry } from '../../docs/openapi.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { historicalExample } from '../weather/historical.examples.js';

import { fromHistoricalResult } from './export.builders.js';
import { explorerExport, listExport, recordExport } from './export.controller.js';
import {
  explorerExportValidation,
  jsonListSchema,
  jsonReportSchema,
  listExportValidation,
  recordExportValidation,
} from './export.schemas.js';
import { buildJsonReport, buildJsonSummary } from './json-report.js';

export function createExportRouter() {
  const router = Router();
  const exportLimiter = rateLimit({
    windowMs: 60_000,
    limit: env.EXPORT_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError('RATE_LIMITED', 'Too many exports. Try again later.')),
  });

  router.get('/history/export', exportLimiter, validate(listExportValidation), listExport);
  router.get('/history/:id/export', exportLimiter, validate(recordExportValidation), recordExport);
  router.get(
    '/weather/historical/export',
    exportLimiter,
    validate(explorerExportValidation),
    explorerExport,
  );
  return router;
}

const exampleInput = fromHistoricalResult(
  { ...historicalExample, daily: historicalExample.daily.slice(0, 1) },
  { name: 'Colombo', admin1: 'Western Province', country: 'Sri Lanka' },
  new Date('2026-12-19T04:05:00.000Z'),
);
const example = buildJsonReport(exampleInput);
const listExampleRecord = buildJsonSummary(exampleInput);
const exampleSavedMetadata = {
  id: 'f512bb89-1433-48fe-a87e-26142fdaf39e',
  notes: null,
  createdAt: example.generatedAt,
  updatedAt: example.generatedAt,
  fetchedAt: example.source.fetchedAt,
};
const listExample = {
  schemaVersion: 1,
  generatedAt: example.generatedAt,
  generator: example.generator,
  filters: {
    q: null,
    unit: null,
    dateFrom: null,
    dateTo: null,
    sortBy: 'createdAt',
    order: 'desc',
  },
  count: 1,
  records: [
    {
      ...listExampleRecord,
      record: exampleSavedMetadata,
      integrity: 'ok',
    },
  ],
};
const errors = {
  400: commonErrors[400],
  404: commonErrors[404],
  409: jsonResponse('The saved record must be refreshed before export.', errorEnvelope),
  429: commonErrors[429],
  502: commonErrors[502],
  504: commonErrors[504],
};
function fileResponse(kind: 'record' | 'list' | 'explorer') {
  const list = kind === 'list';
  return {
    description: 'File attachment. The examples are abridged.',
    headers: {
      'Content-Disposition': { schema: { type: 'string' as const } },
      'Cache-Control': { schema: { type: 'string' as const, enum: ['no-store'] } },
      'X-Content-Type-Options': { schema: { type: 'string' as const, enum: ['nosniff'] } },
      'Content-Length': { schema: { type: 'integer' as const } },
    },
    content: {
      'text/csv': {
        schema: z.string(),
        example: list
          ? 'record_id,location_name,unit\r\nf512bb89-1433-48fe-a87e-26142fdaf39e,Colombo,celsius\r\n'
          : 'location_name,date,temperature_max_c\r\nColombo,2026-12-01,33.4\r\n',
      },
      'application/json': {
        schema: list ? jsonListSchema : jsonReportSchema,
        example: list
          ? listExample
          : kind === 'record'
            ? { ...example, record: exampleSavedMetadata }
            : example,
      },
    },
  };
}

openApiRegistry.registerPath({
  method: 'get',
  path: `${API_PREFIX}/history/{id}/export`,
  tags: ['Weather Export'],
  summary: 'Export one saved weather record from the database',
  request: recordExportValidation,
  responses: { 200: fileResponse('record'), ...errors },
});
openApiRegistry.registerPath({
  method: 'get',
  path: `${API_PREFIX}/history/export`,
  tags: ['Weather Export'],
  summary: 'Export all saved summaries matching the history filters',
  description:
    'Filters match overlapping dates and retain the saved history sort order. This download is not paginated.',
  request: listExportValidation,
  responses: { 200: fileResponse('list'), ...errors },
});
openApiRegistry.registerPath({
  method: 'get',
  path: `${API_PREFIX}/weather/historical/export`,
  tags: ['Weather Export'],
  summary: 'Export Explorer results using the historical weather cache',
  request: explorerExportValidation,
  responses: { 200: fileResponse('explorer'), ...errors },
});
