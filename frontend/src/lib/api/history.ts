import { apiFetch } from '@/lib/api';
import { type CreateSavedRecord, savedRecordDetailSchema } from '@/types/history';

export function createSavedRecord(
  body: CreateSavedRecord,
  { signal }: { signal?: AbortSignal } = {},
) {
  return apiFetch('/api/history', savedRecordDetailSchema, signal, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}
