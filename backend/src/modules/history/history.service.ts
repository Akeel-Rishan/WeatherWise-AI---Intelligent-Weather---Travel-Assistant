import type { z } from 'zod';

import { env } from '../../config/env.js';
import { formatValidationIssues, type RequestSource } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { getHistorical } from '../weather/historical.service.js';
import { roundCoordinate } from '../weather/lib/coordinates.js';
import {
  fromDateColumn,
  toDateColumn,
  toRecordDetail,
  toRecordSummary,
  weatherWrite,
} from './history.mapper.js';
import {
  countRecords,
  duplicateRecord,
  findRecord,
  findRecordId,
  insertRecord,
  readRecordPage,
  recordLimitReached,
  removeRecord,
  writeRecord,
} from './history.repository.js';
import {
  createRecordBody,
  listRecordsQuery,
  patchRecordBody,
  recordParams,
  savedDateIssues,
} from './history.schemas.js';
import type {
  CreateRecordInput,
  ListRecordsInput,
  PatchRecordInput,
  SavedRecordsPage,
  StoredMetadata,
  StoredQuery,
  StoredRecord,
} from './history.types.js';

export { toHistoricalResult } from './history.mapper.js';

function parse<S extends z.ZodType>(schema: S, input: unknown, source: RequestSource): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success)
    throw AppError.validation(formatValidationIssues(result.error.issues, source));
  return result.data;
}

async function logOperation<T>(
  operation: string,
  recordId: string | undefined,
  action: () => Promise<T>,
) {
  const startedAt = performance.now();
  if (recordId && !recordParams.safeParse({ id: recordId }).success) recordId = undefined;
  let result = 'ok';
  try {
    const output = await action();
    if (output && typeof output === 'object' && 'id' in output && typeof output.id === 'string')
      recordId = output.id;
    return output;
  } catch (error) {
    result = error instanceof AppError ? error.code : 'INTERNAL_ERROR';
    throw error;
  } finally {
    logger.info(
      { operation, recordId, result, latencyMs: Math.round(performance.now() - startedAt) },
      'Saved weather record operation completed',
    );
  }
}

async function requireRecord(id: string): Promise<StoredRecord> {
  parse(recordParams, { id }, 'params');
  const record = await findRecord(id);
  if (!record) throw AppError.notFound('Saved record not found');
  return record;
}

type LocationInput = z.output<typeof createRecordBody>['location'];

function queryFor(
  location: Pick<LocationInput, 'latitude' | 'longitude'>,
  startDate: string,
  endDate: string,
  unit: LocationUnit,
): StoredQuery {
  return {
    latitude: roundCoordinate(location.latitude, 4),
    longitude: roundCoordinate(location.longitude, 4),
    startDate: toDateColumn(startDate),
    endDate: toDateColumn(endDate),
    unit: unit === 'celsius' ? 'CELSIUS' : 'FAHRENHEIT',
  };
}

type LocationUnit = z.output<typeof createRecordBody>['unit'];

function historicalInput(query: StoredQuery) {
  return {
    lat: query.latitude,
    lon: query.longitude,
    startDate: fromDateColumn(query.startDate),
    endDate: fromDateColumn(query.endDate),
    unit: query.unit === 'CELSIUS' ? ('celsius' as const) : ('fahrenheit' as const),
  };
}

async function loadWeather(query: StoredQuery, forceRefresh = false) {
  const result = await getHistorical(
    historicalInput(query),
    forceRefresh ? { forceRefresh: true } : { staleIfError: false },
  );
  // An ordinary read may already be loading the same key and could return a stale fallback.
  if (result.meta.stale)
    throw AppError.upstream('Fresh historical weather is temporarily unavailable.');
  return weatherWrite(result);
}

function metadataFor(location: LocationInput, notes: string | null): StoredMetadata {
  return { locationName: location.name, admin1: location.admin1, country: location.country, notes };
}

function weatherQueryChanged(current: StoredQuery, merged: StoredQuery) {
  return (
    current.latitude !== merged.latitude ||
    current.longitude !== merged.longitude ||
    current.startDate.getTime() !== merged.startDate.getTime() ||
    current.endDate.getTime() !== merged.endDate.getTime() ||
    current.unit !== merged.unit
  );
}

export async function createRecord(input: CreateRecordInput) {
  return logOperation('history.create', undefined, async () => {
    const { location, startDate, endDate, unit, notes } = parse(createRecordBody, input, 'body');
    const limit = env.MAX_SAVED_RECORDS;
    if ((await countRecords()) >= limit) throw recordLimitReached(limit);
    const query = queryFor(location, startDate, endDate, unit);
    const weather = await loadWeather(query);
    return toRecordDetail(
      await insertRecord({ ...metadataFor(location, notes ?? null), ...query, ...weather }, limit),
    );
  });
}

export async function listRecords(input: ListRecordsInput = {}): Promise<SavedRecordsPage> {
  return logOperation('history.list', undefined, async () => {
    const query = parse(listRecordsQuery, input, 'query');
    const { items, totalItems } = await readRecordPage(query);
    const totalPages = Math.ceil(totalItems / query.pageSize);
    return {
      items: items.map(toRecordSummary),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems,
        totalPages,
        hasNext: query.page < totalPages,
        hasPrev: query.page > 1,
      },
    };
  });
}

export async function getRecord(id: string) {
  return logOperation('history.get', id, async () => toRecordDetail(await requireRecord(id)));
}

export async function updateRecord(id: string, input: PatchRecordInput) {
  return logOperation('history.update', id, async () => {
    const patch = parse(patchRecordBody, input, 'body');
    const current = await requireRecord(id);
    const startDate = patch.startDate ?? fromDateColumn(current.startDate);
    const endDate = patch.endDate ?? fromDateColumn(current.endDate);
    const issues = savedDateIssues({ startDate, endDate });
    if (issues.length)
      throw AppError.validation(issues.map((issue) => ({ ...issue, source: 'body' })));

    const query = queryFor(
      patch.location ?? current,
      startDate,
      endDate,
      patch.unit ?? historicalInput(current).unit,
    );
    const notes = patch.notes === undefined ? current.notes : patch.notes;
    const metadata = patch.location
      ? metadataFor(patch.location, notes)
      : {
          locationName: current.locationName,
          admin1: current.admin1,
          country: current.country,
          notes,
        };
    if (weatherQueryChanged(current, query)) {
      const existing = await findRecordId(query);
      if (existing && existing !== id) throw duplicateRecord(existing);
      const weather = await loadWeather(query);
      return toRecordDetail(
        await writeRecord(current, { ...query, ...metadata, ...weather }, query),
      );
    }
    if (
      metadata.locationName === current.locationName &&
      metadata.admin1 === current.admin1 &&
      metadata.country === current.country &&
      metadata.notes === current.notes
    )
      return toRecordDetail(current);

    return toRecordDetail(await writeRecord(current, metadata, query));
  });
}

export async function deleteRecord(id: string) {
  return logOperation('history.delete', id, async () => {
    parse(recordParams, { id }, 'params');
    await removeRecord(id);
    return { id, deleted: true as const };
  });
}

export async function refreshRecord(id: string) {
  return logOperation('history.refresh', id, async () => {
    const current = await requireRecord(id);
    const weather = await loadWeather(current, true);
    return toRecordDetail(await writeRecord(current, weather, current));
  });
}
