import type { ValidatedHandler } from '../../middleware/validate.js';
import { sendSuccess } from '../../utils/response.js';
import type {
  createRecordBody,
  listRecordsQuery,
  patchRecordBody,
  recordParams,
} from './history.schemas.js';
import {
  createRecord,
  deleteRecord,
  getRecord,
  listRecords,
  refreshRecord,
  updateRecord,
} from './history.service.js';

type Id = { params: typeof recordParams };

export const createHistory: ValidatedHandler<{ body: typeof createRecordBody }> = async (
  _req,
  res,
) => {
  const record = await createRecord(res.locals.validated.body);
  res.location(`/api/history/${record.id}`);
  sendSuccess(res, record, 201);
};

export const listHistory: ValidatedHandler<{ query: typeof listRecordsQuery }> = async (
  _req,
  res,
) => {
  sendSuccess(res, await listRecords(res.locals.validated.query));
};

export const getHistory: ValidatedHandler<Id> = async (_req, res) => {
  sendSuccess(res, await getRecord(res.locals.validated.params.id));
};

export const updateHistory: ValidatedHandler<Id & { body: typeof patchRecordBody }> = async (
  _req,
  res,
) => {
  const { params, body } = res.locals.validated;
  sendSuccess(res, await updateRecord(params.id, body));
};

export const deleteHistory: ValidatedHandler<Id> = async (_req, res) => {
  sendSuccess(res, await deleteRecord(res.locals.validated.params.id));
};

export const refreshHistory: ValidatedHandler<Id> = async (_req, res) => {
  sendSuccess(res, await refreshRecord(res.locals.validated.params.id));
};
