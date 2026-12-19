import { prisma } from '../../db/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../utils/AppError.js';
import { toDateColumn } from './history.mapper.js';
import type { ListRecordsQuery, RecordWrite, StoredQuery, StoredRecord } from './history.types.js';

const summarySelect = {
  id: true,
  locationName: true,
  country: true,
  admin1: true,
  latitude: true,
  longitude: true,
  startDate: true,
  endDate: true,
  unit: true,
  notes: true,
  summary: true,
  timezone: true,
  containsProvisionalData: true,
  stats: true,
  dataSource: true,
  fetchedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SavedWeatherRecordSelect;

export function escapeContains(value: string): string {
  // Prisma sends contains as a PostgreSQL LIKE/ILIKE pattern.
  return value.replace(/[\\%_]/g, '\\$&');
}

export type ExportRecordFilters = Omit<ListRecordsQuery, 'page' | 'pageSize'>;

export function recordListOptions(query: ExportRecordFilters) {
  const contains = query.q
    ? { contains: escapeContains(query.q), mode: 'insensitive' as const }
    : undefined;
  const where = {
    unit:
      query.unit === undefined ? undefined : query.unit === 'celsius' ? 'CELSIUS' : 'FAHRENHEIT',
    endDate: query.dateFrom ? { gte: toDateColumn(query.dateFrom) } : undefined,
    startDate: query.dateTo ? { lte: toDateColumn(query.dateTo) } : undefined,
    OR: contains
      ? [
          { locationName: contains },
          { admin1: contains },
          { country: contains },
          { notes: contains },
        ]
      : undefined,
  } satisfies Prisma.SavedWeatherRecordWhereInput;
  return {
    where,
    orderBy: [{ [query.sortBy]: query.order }, { id: query.order }],
    select: summarySelect,
  } satisfies Prisma.SavedWeatherRecordFindManyArgs;
}

export async function readRecordExport(query: ExportRecordFilters, maximum: number) {
  const options = recordListOptions(query);
  return prisma.$transaction(
    async (tx) => {
      const totalItems = await tx.savedWeatherRecord.count({ where: options.where });
      const items =
        totalItems > 0 && totalItems <= maximum
          ? await tx.savedWeatherRecord.findMany({
              ...options,
              select: { ...options.select, weatherData: true },
              take: maximum,
            })
          : [];
      return { items, totalItems };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

function uniqueQuery(query: StoredQuery): Prisma.SavedWeatherRecordWhereUniqueInput {
  const { latitude, longitude, startDate, endDate, unit } = query;
  return {
    latitude_longitude_startDate_endDate_unit: { latitude, longitude, startDate, endDate, unit },
  };
}

export async function findRecordId(query: StoredQuery) {
  const existing = await prisma.savedWeatherRecord.findUnique({
    where: uniqueQuery(query),
    select: { id: true },
  });
  return existing?.id;
}

export function duplicateRecord(existingId?: string) {
  return new AppError(
    'CONFLICT',
    'This location, date range and unit are already saved',
    existingId ? { existingId } : undefined,
  );
}

export function recordLimitReached(limit: number) {
  return AppError.conflict(
    'Saved record limit reached (' + limit + '). Delete some records to continue.',
  );
}

function hasCode(error: unknown, code: string) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

export function countRecords() {
  return prisma.savedWeatherRecord.count();
}

export async function insertRecord(data: RecordWrite, limit: number): Promise<StoredRecord> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // The upstream request has finished. Serialize only the cap check and insert.
        await tx.$executeRaw`LOCK TABLE "saved_weather_records" IN SHARE ROW EXCLUSIVE MODE`;
        if ((await tx.savedWeatherRecord.count()) >= limit) {
          const existing = await tx.savedWeatherRecord.findUnique({
            where: uniqueQuery(data),
            select: { id: true },
          });
          if (existing) throw duplicateRecord(existing.id);
          throw recordLimitReached(limit);
        }
        return tx.savedWeatherRecord.create({ data });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  } catch (error) {
    if (hasCode(error, 'P2002')) throw duplicateRecord(await findRecordId(data));
    throw error;
  }
}

export async function readRecordPage(query: ListRecordsQuery) {
  const options = recordListOptions(query);
  return prisma.$transaction(
    async (tx) => {
      const totalItems = await tx.savedWeatherRecord.count({ where: options.where });
      const totalPages = Math.ceil(totalItems / query.pageSize);
      const items =
        query.page > totalPages
          ? []
          : await tx.savedWeatherRecord.findMany({
              ...options,
              skip: (query.page - 1) * query.pageSize,
              take: query.pageSize,
            });
      return { items, totalItems };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

export function findRecord(id: string): Promise<StoredRecord | null> {
  return prisma.savedWeatherRecord.findUnique({ where: { id } });
}

export async function writeRecord(
  current: StoredRecord,
  data: Partial<RecordWrite>,
  target: StoredQuery,
) {
  try {
    return await prisma.savedWeatherRecord.update({
      where: { id: current.id, updatedAt: current.updatedAt },
      // Advance the version even when two operations land in the same millisecond.
      data: { ...data, updatedAt: new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1)) },
    });
  } catch (error) {
    if (hasCode(error, 'P2002')) throw duplicateRecord(await findRecordId(target));
    if (hasCode(error, 'P2025')) {
      if (!(await findRecord(current.id))) throw AppError.notFound('Saved record not found');
      throw AppError.conflict(
        'This saved record changed while the request was running. Try again.',
      );
    }
    throw error;
  }
}

export async function removeRecord(id: string) {
  try {
    await prisma.savedWeatherRecord.delete({ where: { id }, select: { id: true } });
  } catch (error) {
    if (hasCode(error, 'P2025')) throw AppError.notFound('Saved record not found');
    throw error;
  }
}
