'use client';

import { toast } from 'sonner';

import { refreshSavedRecord } from '@/lib/api/history';
import { normalizeError } from '@/lib/errors';
import { historyKeys } from '@/lib/query-keys';
import type { SavedRecordSummary } from '@/types/history';

import { useRecordMutation } from './use-record-mutation';

export function useRefreshRecord(original: SavedRecordSummary) {
  const mutation = useRecordMutation(original.id, () => refreshSavedRecord(original.id));
  const key = historyKeys.detail(original.id);
  const { client } = mutation;

  function refresh(onChanged?: () => void) {
    return mutation.run(
      undefined,
      (record) => {
        void client.cancelQueries({ queryKey: key });
        client.setQueryData(key, record);
        void client.invalidateQueries({ queryKey: historyKeys.lists });
        if (record.fetchedAt === original.fetchedAt) toast.info('Already up to date');
        else {
          toast.success('Weather data refreshed');
          onChanged?.();
        }
      },
      (error) => {
        const view = normalizeError(error);
        toast.error(view.title, { description: view.message });
      },
    );
  }
  return { refresh, pending: mutation.pending, error: mutation.error };
}
