import { currentTime } from '../../lib/clock.js';
import { z } from 'zod';

import { env } from '../../config/env.js';
import { openApiRegistry } from '../../docs/openapi.js';
import {
  historicalRecord,
  historicalStats,
  historicalUnits,
} from '../weather/historical.schemas.js';
import { validateDateRange } from '../weather/lib/date-range.js';
import { isValidDateString } from '../weather/lib/time.js';
import { temperatureUnit } from '../weather/weather.schemas.js';

export function sanitizeText(value: string) {
  return value
    .replace(/\s+/gu, ' ')
    .replace(/\p{Cc}/gu, '')
    .replace(/ +/g, ' ')
    .trim();
}

export function sanitizeNotes(value: string | null) {
  return value?.replace(/\p{Cc}/gu, '').trim() || null;
}

const notes = z.preprocess(
  (value) => (typeof value === 'string' ? sanitizeNotes(value) : value),
  z.string().max(500).nullable(),
);
const placeText = z.preprocess(
  (value) => (typeof value === 'string' ? sanitizeText(value) : value),
  z.string().max(120).nullable(),
);
const date = z
  .string()
  .refine(isValidDateString, { message: 'Use a valid YYYY-MM-DD date', abort: true })
  .openapi({ format: 'date', example: '2026-12-01' });
const id = z.uuid().openapi({ example: 'f512bb89-1433-48fe-a87e-26142fdaf39e' });

export const recordLocationInput = openApiRegistry.register(
  'SavedRecordLocationInput',
  z.strictObject({
    name: z.preprocess(
      (value) => (typeof value === 'string' ? sanitizeText(value) : value),
      z.string().min(1).max(120),
    ),
    admin1: placeText,
    country: placeText,
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
);

export function savedDateIssues(range: { startDate: string; endDate: string }) {
  return validateDateRange(range, {
    minDate: env.HISTORICAL_MIN_DATE,
    maxDays: env.HISTORICAL_MAX_RANGE_DAYS,
    utcToday: currentTime().toISOString().slice(0, 10),
  });
}

const writeFields = z.strictObject({
  location: recordLocationInput,
  startDate: date,
  endDate: date,
  unit: temperatureUnit,
  notes: notes.optional(),
});

export const createRecordBody = openApiRegistry.register(
  'CreateSavedRecord',
  writeFields
    .extend({
      unit: temperatureUnit.default('celsius'),
    })
    .superRefine((range, ctx) => {
      for (const issue of savedDateIssues(range)) {
        ctx.addIssue({ code: 'custom', path: [issue.path], message: issue.message });
      }
    }),
);

export const patchRecordBody = openApiRegistry.register(
  'UpdateSavedRecord',
  writeFields
    .partial()
    .refine(
      (patch) => Object.values(patch).some((value) => value !== undefined),
      'No changes provided',
    )
    .openapi({ minProperties: 1 }),
);

const positiveInteger = (max: number) =>
  z.preprocess(
    (value) => (typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value),
    z.number().int().min(1).max(max),
  );

const recordFilters = {
  q: z
    .preprocess(
      (value) => (typeof value === 'string' ? sanitizeText(value) : value),
      z.string().min(1).max(100),
    )
    .optional(),
  unit: temperatureUnit.optional(),
  dateFrom: date.optional(),
  dateTo: date.optional(),
  sortBy: z
    .enum(['createdAt', 'updatedAt', 'locationName', 'startDate', 'endDate'])
    .default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
};
const validOverlap = ({ dateFrom, dateTo }: { dateFrom?: string; dateTo?: string }) =>
  !dateFrom || !dateTo || dateFrom <= dateTo;
const overlapError = {
  path: ['dateFrom'],
  message: 'Date from must be on or before date to',
};

export const recordFiltersQuery = z.object(recordFilters).refine(validOverlap, overlapError);

export const listRecordsQuery = z
  .object({
    page: positiveInteger(Number.MAX_SAFE_INTEGER).default(1),
    pageSize: positiveInteger(50).default(10),
    ...recordFilters,
  })
  .refine(validOverlap, overlapError);

export const recordParams = z.object({ id });

const location = z.object({
  name: z.string(),
  admin1: z.string().nullable(),
  country: z.string().nullable(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().nullable(),
});

export const recordSummary = openApiRegistry.register(
  'SavedRecordSummary',
  z.object({
    id,
    location,
    startDate: date,
    endDate: date,
    days: z.number().int().positive(),
    unit: temperatureUnit,
    notes: z.string().nullable(),
    summary: z.string().nullable(),
    stats: historicalStats.nullable(),
    containsProvisionalData: z.boolean(),
    dataSource: z.string(),
    fetchedAt: z.iso.datetime(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    integrity: z.enum(['ok', 'degraded']),
  }),
);

export const recordDetail = openApiRegistry.register(
  'SavedRecordDetail',
  recordSummary.extend({
    daily: z.array(historicalRecord),
    units: historicalUnits,
  }),
);

export const recordsPage = openApiRegistry.register(
  'SavedRecordsPage',
  z.object({
    items: z.array(recordSummary),
    pagination: z.object({
      page: z.number().int().positive(),
      pageSize: z.number().int().positive(),
      totalItems: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative(),
      hasNext: z.boolean(),
      hasPrev: z.boolean(),
    }),
  }),
);

export const deletedRecord = openApiRegistry.register(
  'DeletedSavedRecord',
  z.object({ id, deleted: z.literal(true) }),
);
