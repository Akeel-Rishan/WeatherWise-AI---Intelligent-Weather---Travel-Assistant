import { apiFetch } from '@/lib/api';
import { toApiQuery, type ListParams } from '@/lib/history/list-params';
import {
  deletedRecordSchema,
  savedRecordDetailSchema,
  savedRecordsPageSchema,
  type CreateSavedRecord,
  type UpdateSavedRecord,
} from '@/types/history';

const historyPath = '/api/history';

export function createSavedRecord(
  body: CreateSavedRecord,
  { signal }: { signal?: AbortSignal } = {},
) {
  return apiFetch(historyPath, savedRecordDetailSchema, signal, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

export function listSavedRecords(params: ListParams, { signal }: { signal?: AbortSignal } = {}) {
  return apiFetch(`${historyPath}?${toApiQuery(params)}`, savedRecordsPageSchema, signal);
}

export function getSavedRecord(id: string, { signal }: { signal?: AbortSignal } = {}) {
  return apiFetch(`${historyPath}/${encodeURIComponent(id)}`, savedRecordDetailSchema, signal);
}

export function updateSavedRecord(id: string, patch: UpdateSavedRecord) {
  return apiFetch(`${historyPath}/${encodeURIComponent(id)}`, savedRecordDetailSchema, undefined, {
    method: 'PATCH',
    body: JSON.stringify(patch),
    headers: { 'Content-Type': 'application/json' },
  });
}

export function deleteSavedRecord(id: string) {
  return apiFetch(`${historyPath}/${encodeURIComponent(id)}`, deletedRecordSchema, undefined, {
    method: 'DELETE',
  });
}

export function refreshSavedRecord(id: string) {
  return apiFetch(
    `${historyPath}/${encodeURIComponent(id)}/refresh`,
    savedRecordDetailSchema,
    undefined,
    {
      method: 'POST',
    },
  );
}
