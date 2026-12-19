import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { toRecordDetail } from '../history/history.mapper.js';
import {
  findRecord,
  readRecordExport,
  type ExportRecordFilters,
} from '../history/history.repository.js';
import { getHistorical } from '../weather/historical.service.js';
import type { HistoricalQuery } from '../weather/historical.types.js';

import {
  buildListExport,
  buildRecordExport,
  fromHistoricalResult,
  fromSavedRecord,
} from './export.builders.js';
import type { ExportFile, ExportFormat, ExportOptions } from './export.types.js';

async function generate(
  operation: string,
  options: ExportOptions,
  build: () => Promise<ExportFile>,
) {
  const startedAt = performance.now();
  let file: ExportFile | undefined;
  let status = 'ok';
  try {
    file = await build();
    return file;
  } catch (error) {
    status = error instanceof AppError ? error.code : 'INTERNAL_ERROR';
    throw error;
  } finally {
    logger.info(
      {
        operation,
        format: options.format,
        layout: options.format === 'csv' ? (options.layout ?? null) : null,
        recordCount: file?.count ?? null,
        bytes: file ? Buffer.byteLength(file.body) : null,
        status,
        latencyMs: Math.round(performance.now() - startedAt),
      },
      'Weather export completed',
    );
  }
}

export function exportSavedRecord(id: string, options: ExportOptions) {
  return generate('export.record', options, async () => {
    const stored = await findRecord(id);
    if (!stored) throw AppError.notFound('Saved record not found');
    const record = toRecordDetail(stored);
    if (record.integrity === 'degraded') {
      throw AppError.conflict(
        "This record's stored weather data couldn't be read. Refresh the record before exporting.",
      );
    }
    return buildRecordExport(fromSavedRecord(record, new Date()), options);
  });
}

export function exportSavedList(filters: ExportRecordFilters, format: ExportFormat) {
  return generate('export.list', { format }, async () => {
    const maximum = env.MAX_EXPORT_RECORDS;
    const { items, totalItems } = await readRecordExport(filters, maximum);
    if (totalItems > maximum) {
      throw new AppError(
        'VALIDATION_ERROR',
        `Too many records to export (${totalItems}). Narrow your filters; the maximum is ${maximum}.`,
      );
    }
    if (!totalItems) throw AppError.notFound('No records match these filters');
    return buildListExport(items.map(toRecordDetail), filters, new Date(), format);
  });
}

export function exportExplorerWeather({
  format,
  layout,
  name,
  admin1,
  country,
  ...query
}: HistoricalQuery & ExportOptions & { name?: string; admin1?: string; country?: string }) {
  return generate('export.explorer', { format, layout }, async () => {
    const result = await getHistorical(query);
    const place = {
      name: name || `${result.location.requestedLatitude}, ${result.location.requestedLongitude}`,
      admin1: admin1 || null,
      country: country || null,
    };
    return buildRecordExport(fromHistoricalResult(result, place, new Date()), { format, layout });
  });
}
