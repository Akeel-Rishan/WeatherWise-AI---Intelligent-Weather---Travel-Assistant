import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { historicalExample } from '../weather/historical.examples.js';
import { getHistorical } from '../weather/historical.service.js';
import {
  fromDateColumn,
  toDateColumn,
  toHistoricalResult,
  toRecordDetail,
  toRecordSummary,
  weatherWrite,
} from './history.mapper.js';
import * as repository from './history.repository.js';
import {
  createRecord,
  deleteRecord,
  getRecord,
  listRecords,
  refreshRecord,
  updateRecord,
} from './history.service.js';
import type { StoredRecord } from './history.types.js';

vi.mock('../weather/historical.service.js', () => ({ getHistorical: vi.fn() }));
vi.mock('./history.repository.js', async (original) => ({
  ...(await original<typeof import('./history.repository.js')>()),
  countRecords: vi.fn(),
  findRecord: vi.fn(),
  findRecordId: vi.fn(),
  insertRecord: vi.fn(),
  readRecordPage: vi.fn(),
  removeRecord: vi.fn(),
  writeRecord: vi.fn(),
}));
const api = vi.mocked(repository);
const historical = vi.mocked(getHistorical);
const id = 'f512bb89-1433-48fe-a87e-26142fdaf39e';
const secondId = 'f512bb89-1433-48fe-a87e-26142fdaf39f';
const location = {
  name: 'Colombo',
  admin1: 'Western Province',
  country: 'Sri Lanka',
  latitude: 6.927141,
  longitude: 79.861211,
};
const input = { location, startDate: '2026-12-01', endDate: '2026-12-03', notes: 'Keep private' };
const stored = {
  id,
  latitude: 6.9271,
  longitude: 79.8612,
  locationName: location.name,
  admin1: location.admin1,
  country: location.country,
  notes: input.notes,
  startDate: toDateColumn(input.startDate),
  endDate: toDateColumn(input.endDate),
  unit: 'CELSIUS',
  ...weatherWrite(historicalExample),
  stats: historicalExample.stats,
  weatherData: historicalExample.daily,
  createdAt: new Date('2026-12-19T06:00:00Z'),
  updatedAt: new Date('2026-12-19T06:10:00Z'),
} satisfies StoredRecord;

beforeEach(() => {
  vi.resetAllMocks();
  historical.mockResolvedValue(historicalExample);
  api.countRecords.mockResolvedValue(0);
  api.findRecordId.mockResolvedValue(undefined);
  api.findRecord.mockResolvedValue(stored);
  api.insertRecord.mockResolvedValue(stored);
  api.writeRecord.mockImplementation(
    async (row, patch) =>
      ({ ...row, ...patch }) as Awaited<ReturnType<typeof repository.writeRecord>>,
  );
});
afterEach(() => vi.restoreAllMocks());

it('maps UTC-only dates, summarizes without daily data, and reconstructs a saved historical result', () => {
  expect(toDateColumn('2026-12-01').toISOString()).toBe('2026-12-01T00:00:00.000Z');
  expect(fromDateColumn(stored.startDate)).toBe('2026-12-01');
  const summary = toRecordSummary(stored);
  expect(summary).toMatchObject({
    startDate: '2026-12-01',
    endDate: '2026-12-03',
    days: 3,
    integrity: 'ok',
  });
  expect(summary).not.toHaveProperty('daily');
  expect(toHistoricalResult(toRecordDetail(stored))).toMatchObject({
    daily: historicalExample.daily,
    summary: historicalExample.summary,
    stats: historicalExample.stats,
    range: historicalExample.range,
    meta: { fetchedAt: historicalExample.meta.fetchedAt },
  });
});

it('degrades corrupt JSON safely and logs only the affected field and record ID', () => {
  const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
  const corrupted = { ...stored, weatherData: [{ note: 'discard this' }], stats: { bogus: true } };
  expect(toRecordDetail(corrupted)).toMatchObject({
    daily: [],
    stats: null,
    integrity: 'degraded',
  });
  expect(toRecordSummary(corrupted)).toMatchObject({ stats: null, integrity: 'degraded' });
  expect(warn).toHaveBeenCalledWith({ recordId: id, field: 'daily' }, expect.any(String));
  expect(warn).toHaveBeenCalledWith({ recordId: id, field: 'stats' }, expect.any(String));
  expect(JSON.stringify(warn.mock.calls)).not.toContain('discard this');
});

it('rounds coordinates before calling historical weather and stores the returned snapshot', async () => {
  const info = vi.spyOn(logger, 'info').mockImplementation(() => undefined);
  const data = await createRecord({ ...input, unit: 'fahrenheit' });
  expect(historical).toHaveBeenCalledExactlyOnceWith(
    {
      startDate: input.startDate,
      endDate: input.endDate,
      lat: 6.9271,
      lon: 79.8612,
      unit: 'fahrenheit',
    },
    { staleIfError: false },
  );
  expect(api.insertRecord).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      latitude: 6.9271,
      longitude: 79.8612,
      unit: 'FAHRENHEIT',
      weatherData: historicalExample.daily,
      stats: historicalExample.stats,
      summary: historicalExample.summary,
      timezone: 'Asia/Colombo',
    }),
    env.MAX_SAVED_RECORDS,
  );
  expect(data.id).toBe(id);
  const operation = info.mock.calls[0][0];
  expect(operation).toMatchObject({
    operation: 'history.create',
    result: 'ok',
    recordId: id,
    latencyMs: expect.any(Number),
  });
  for (const value of ['Colombo', 'Keep private', '6.9271'])
    expect(JSON.stringify(operation)).not.toContain(value);
});

it('enforces the cap before weather lookup and propagates upstream or unique conflicts', async () => {
  api.countRecords.mockResolvedValueOnce(env.MAX_SAVED_RECORDS);
  await expect(createRecord(input)).rejects.toMatchObject({
    code: 'CONFLICT',
    message: expect.stringContaining('Saved record limit reached'),
  });
  expect(historical).not.toHaveBeenCalled();
  historical.mockRejectedValueOnce(AppError.upstream());
  await expect(createRecord(input)).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
  expect(api.insertRecord).not.toHaveBeenCalled();

  // The repository maps Prisma P2002 to this public conflict after looking up the unique key.
  api.insertRecord.mockRejectedValueOnce(repository.duplicateRecord(id));
  await expect(createRecord(input)).rejects.toMatchObject({
    code: 'CONFLICT',
    details: { existingId: id },
  });
});

it.each([
  [{ notes: null }, { notes: null }],
  [{ location: { ...location, name: 'Colombo station' } }, { locationName: 'Colombo station' }],
])('updates metadata without weather when given %j', async (patch, values) => {
  await updateRecord(id, patch);
  expect(historical).not.toHaveBeenCalled();
  expect(api.writeRecord.mock.calls[0][1]).toMatchObject(values);
  expect(api.writeRecord.mock.calls[0][1]).not.toHaveProperty('weatherData');
});

it.each([
  [{ endDate: '2026-12-06' }, { startDate: '2026-12-01', endDate: '2026-12-06', unit: 'celsius' }],
  [
    { unit: 'fahrenheit' as const },
    { startDate: '2026-12-01', endDate: '2026-12-03', unit: 'fahrenheit' },
  ],
  [{ location: { ...location, latitude: 7.123456 } }, { lat: 7.1235, unit: 'celsius' }],
])('fetches merged weather when the patch is %j', async (patch, expected) => {
  await updateRecord(id, patch);
  expect(historical).toHaveBeenCalledExactlyOnceWith(expect.objectContaining(expected), {
    staleIfError: false,
  });
  expect(api.writeRecord.mock.calls[0][1]).toMatchObject({ weatherData: historicalExample.daily });
});

it('validates merged dates, rejects empty or unknown patches, and preserves exact no-ops', async () => {
  await expect(updateRecord(id, { startDate: '2026-12-04' })).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
    details: [
      { path: 'startDate', message: expect.stringContaining('before end date'), source: 'body' },
    ],
  });
  await expect(updateRecord(id, {})).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  const unexpected = { notes: null, extra: 'bad' };
  await expect(updateRecord(id, unexpected)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  const same = await updateRecord(id, { ...input, unit: 'celsius' });
  expect(same.updatedAt).toBe(stored.updatedAt.toISOString());
  expect(historical).not.toHaveBeenCalled();
  expect(api.writeRecord).not.toHaveBeenCalled();
});

it('preserves the old record on duplicate, failed upstream lookup, and failed refresh', async () => {
  api.findRecordId.mockResolvedValueOnce(secondId);
  await expect(updateRecord(id, { unit: 'fahrenheit' })).rejects.toMatchObject({
    code: 'CONFLICT',
    details: { existingId: secondId },
  });
  expect(historical).not.toHaveBeenCalled();
  historical.mockRejectedValueOnce(AppError.upstream()).mockRejectedValueOnce(AppError.upstream());
  await expect(updateRecord(id, { unit: 'fahrenheit' })).rejects.toMatchObject({
    code: 'UPSTREAM_ERROR',
  });
  await expect(refreshRecord(id)).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
  expect(api.writeRecord).not.toHaveBeenCalled();

  await refreshRecord(id);
  expect(historical).toHaveBeenLastCalledWith(
    expect.objectContaining({ startDate: input.startDate }),
    { forceRefresh: true },
  );
  expect(api.writeRecord).toHaveBeenCalledOnce();
});

it('formats pagination and uses saved storage for reads and deletes', async () => {
  api.readRecordPage
    .mockResolvedValueOnce({ items: [stored], totalItems: 25 })
    .mockResolvedValueOnce({ items: [], totalItems: 25 });
  expect(await listRecords({ page: 2 })).toMatchObject({
    items: [{ id }],
    pagination: {
      page: 2,
      pageSize: 10,
      totalItems: 25,
      totalPages: 3,
      hasNext: true,
      hasPrev: true,
    },
  });
  expect((await listRecords({ page: 99 })).pagination).toMatchObject({
    hasNext: false,
    hasPrev: true,
    totalPages: 3,
  });
  expect((await getRecord(id)).daily).toEqual(stored.weatherData);
  api.findRecord.mockResolvedValueOnce(null);
  await expect(getRecord(id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  expect(await deleteRecord(id)).toEqual({ id, deleted: true });
  expect(historical).not.toHaveBeenCalled();
});
