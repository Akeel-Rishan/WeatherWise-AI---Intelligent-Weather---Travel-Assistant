import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { API_PREFIX } from '../../config/constants.js';
import { env } from '../../config/env.js';
import {
  errorEnvelope,
  jsonResponse,
  openApiRegistry,
  successEnvelope,
} from '../../docs/openapi.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { historicalExample } from '../weather/historical.examples.js';
import type { HistoricalWeatherResult } from '../weather/historical.types.js';
import { buildHistoricalSummary } from '../weather/lib/historical-summary.js';
import {
  createHistory,
  deleteHistory,
  getHistory,
  listHistory,
  refreshHistory,
  updateHistory,
} from './history.controller.js';
import {
  createRecordBody,
  deletedRecord,
  listRecordsQuery,
  patchRecordBody,
  recordDetail,
  recordParams,
  recordsPage,
} from './history.schemas.js';
import type { SavedRecordSummary } from './history.types.js';

const path = `${API_PREFIX}/history`;
const recordPath = `${path}/{id}`;
const create = { body: createRecordBody };
const list = { query: listRecordsQuery };
const byId = { params: recordParams };
const patch = { ...byId, body: patchRecordBody };

function historyLimiter(limit: number) {
  return rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError('RATE_LIMITED', 'Too many saved weather requests. Try again later.')),
  });
}
export function createHistoryRouter() {
  const router = Router();
  const reads = historyLimiter(env.HISTORY_RATE_LIMIT_MAX);
  const writes = historyLimiter(env.HISTORY_WRITE_RATE_LIMIT_MAX);
  router.use((req, res, next) =>
    (req.method === 'GET' || req.method === 'HEAD' ? reads : writes)(req, res, next),
  );
  router.post('/', validate(create), createHistory);
  router.get('/', validate(list), listHistory);
  router.get('/:id', validate(byId), getHistory);
  router.patch('/:id', validate(patch), updateHistory);
  router.delete('/:id', validate(byId), deleteHistory);
  router.post('/:id/refresh', validate(byId), refreshHistory);
  return router;
}

const id = 'f512bb89-1433-48fe-a87e-26142fdaf39e';
const location = {
  name: 'Colombo',
  admin1: 'Western Province',
  country: 'Sri Lanka',
  latitude: 6.9271,
  longitude: 79.8612,
};
const dateRange = { startDate: '2026-12-01', endDate: '2026-12-10' };
const [first, second, third] = historicalExample.daily;
const exampleStats = {
  ...historicalExample.stats,
  coverage: { daysRequested: 10, daysWithData: 10, daysMissing: 0 },
  temperature: { ...historicalExample.stats.temperature, mean: 27.1, meanMax: 30.1, meanMin: 25 },
  precipitation: {
    ...historicalExample.stats.precipitation,
    rainyDays: 8,
    dryDays: 2,
    total: 46.9,
    averagePerDay: 4.69,
  },
  wind: {
    maxSpeed: { value: 26, date: '2026-12-08' },
    maxGust: { value: 47.5, date: '2026-12-06' },
  },
  conditions: [
    { category: 'drizzle', days: 5 },
    { category: 'rain', days: 5 },
  ],
} satisfies HistoricalWeatherResult['stats'];
const summaryExample = {
  id,
  location: { ...location, timezone: 'Asia/Colombo' },
  ...dateRange,
  days: 10,
  notes: 'PRD example',
  unit: 'celsius',
  summary: buildHistoricalSummary({
    range: { ...dateRange, days: 10 },
    units: historicalExample.units,
    stats: exampleStats,
  }),
  stats: exampleStats,
  containsProvisionalData: false,
  dataSource: 'Open-Meteo',
  fetchedAt: '2026-12-19T04:05:00.000Z',
  createdAt: '2026-12-19T04:05:01.000Z',
  updatedAt: '2026-12-19T04:05:01.000Z',
  integrity: 'ok',
} satisfies SavedRecordSummary;

const successDetail = successEnvelope(recordDetail).openapi({
  example: {
    success: true,
    data: { ...summaryExample, daily: [first, second, third], units: historicalExample.units },
  },
});
const successList = successEnvelope(recordsPage).openapi({
  example: {
    success: true,
    data: {
      items: [summaryExample],
      pagination: {
        page: 1,
        pageSize: 10,
        totalItems: 1,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    },
  },
});
const successDelete = successEnvelope(deletedRecord).openapi({
  example: { success: true, data: { id, deleted: true } },
});

const cacheHeader = {
  'Cache-Control': { schema: { type: 'string' as const, enum: ['no-store'] } },
};

function historyResponse<T extends Parameters<typeof jsonResponse>[1]>(
  description: string,
  schema: T,
) {
  const response = jsonResponse(description, schema);
  return { ...response, headers: { ...response.headers, ...cacheHeader } };
}

function failure(
  code: ConstructorParameters<typeof AppError>[0],
  message: string,
  details?: unknown,
) {
  return historyResponse(
    message,
    errorEnvelope.openapi({
      example: {
        success: false,
        error: { code, message, ...(details ? { details } : {}) },
        requestId: 'history-example-request',
      },
    }),
  );
}

const invalid = failure('VALIDATION_ERROR', 'Invalid request', [
  { path: 'endDate', message: 'Use a valid YYYY-MM-DD date', source: 'body' },
]);
const limited = failure('RATE_LIMITED', 'Too many saved weather requests. Try again later.');
const missing = failure('NOT_FOUND', 'Saved record not found');
const upstream = {
  502: failure('UPSTREAM_ERROR', 'An upstream service failed to respond successfully.'),
  504: failure('UPSTREAM_TIMEOUT', 'The upstream request timed out.'),
};
const conflict = failure('CONFLICT', 'This location, date range and unit are already saved', {
  existingId: id,
});
const detail = historyResponse(
  'Saved daily weather. The Colombo example displays 3 of the 10 daily items.',
  successDetail,
);
const tags = ['Weather History'];

openApiRegistry.registerPath({
  method: 'post',
  path,
  tags,
  summary: 'Save a historical weather record',
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: createRecordBody.openapi({
            example: { location, ...dateRange, unit: 'celsius', notes: 'PRD example' },
          }),
          example: { location, ...dateRange, unit: 'celsius', notes: 'PRD example' },
        },
      },
    },
  },
  responses: {
    201: {
      ...detail,
      headers: {
        ...detail.headers,
        Location: { schema: { type: 'string', example: `${path}/${id}` } },
      },
    },
    400: invalid,
    409: conflict,
    429: limited,
    ...upstream,
  },
});
openApiRegistry.registerPath({
  method: 'get',
  path,
  tags,
  summary: 'List saved weather records',
  request: list,
  responses: {
    200: historyResponse(
      'Paginated summaries. Date filters match overlapping records.',
      successList,
    ),
    400: invalid,
    429: limited,
  },
});
openApiRegistry.registerPath({
  method: 'get',
  path: recordPath,
  tags,
  summary: 'Read a saved weather record',
  request: byId,
  responses: { 200: detail, 400: invalid, 404: missing, 429: limited },
});
openApiRegistry.registerPath({
  method: 'patch',
  path: recordPath,
  tags,
  summary: 'Update a saved weather record',
  request: {
    ...byId,
    body: {
      required: true,
      content: {
        'application/json': {
          schema: patchRecordBody.openapi({
            example: { endDate: '2026-12-12', notes: 'Extended the date range' },
          }),
          example: { notes: 'Updated notes for review' },
        },
      },
    },
  },
  responses: { 200: detail, 400: invalid, 404: missing, 409: conflict, 429: limited, ...upstream },
});
openApiRegistry.registerPath({
  method: 'delete',
  path: recordPath,
  tags,
  summary: 'Delete a saved weather record',
  request: byId,
  responses: {
    200: historyResponse('Record deleted.', successDelete),
    400: invalid,
    404: missing,
    429: limited,
  },
});
openApiRegistry.registerPath({
  method: 'post',
  path: `${recordPath}/refresh`,
  tags,
  summary: 'Fetch fresh weather for a saved record',
  request: byId,
  responses: { 200: detail, 400: invalid, 404: missing, 409: conflict, 429: limited, ...upstream },
});
