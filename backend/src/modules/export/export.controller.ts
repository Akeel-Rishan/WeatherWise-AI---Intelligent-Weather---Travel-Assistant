import type { Response } from 'express';

import type { ValidatedHandler } from '../../middleware/validate.js';

import type {
  explorerExportValidation,
  listExportValidation,
  recordExportValidation,
} from './export.schemas.js';
import { exportExplorerWeather, exportSavedList, exportSavedRecord } from './export.service.js';
import type { ExportFile, ExportFormat } from './export.types.js';
import { contentDisposition } from './filename.js';

function sendFile(res: Response, file: ExportFile, format: ExportFormat) {
  res
    .status(200)
    .set({
      'Content-Type':
        format === 'csv' ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8',
      'Content-Disposition': contentDisposition(file.filename),
      'Content-Length': String(Buffer.byteLength(file.body)),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    .end(file.body, 'utf8');
}

export const recordExport: ValidatedHandler<typeof recordExportValidation> = async (_req, res) => {
  const {
    params: { id },
    query,
  } = res.locals.validated;
  sendFile(res, await exportSavedRecord(id, query), query.format);
};

export const listExport: ValidatedHandler<typeof listExportValidation> = async (_req, res) => {
  const { format, ...filters } = res.locals.validated.query;
  sendFile(res, await exportSavedList(filters, format), format);
};

export const explorerExport: ValidatedHandler<typeof explorerExportValidation> = async (
  _req,
  res,
) => {
  const query = res.locals.validated.query;
  sendFile(res, await exportExplorerWeather(query), query.format);
};
