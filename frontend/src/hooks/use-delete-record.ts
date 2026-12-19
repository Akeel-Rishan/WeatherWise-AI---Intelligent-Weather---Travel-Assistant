'use client';

import { toast } from 'sonner';

import { deleteSavedRecord } from '@/lib/api/history';
import { historyKeys } from '@/lib/query-keys';
import { useHistoryUiStore } from '@/stores/history-ui-store';
import { ApiError } from '@/types/api';

import { useRecordMutation } from './use-record-mutation';

export function useDeleteRecord(id: string) {
  const mutation = useRecordMutation(id, async () => {
    try {
      await deleteSavedRecord(id);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
  });

  function remove(onDone: () => void) {
    return mutation.run(undefined, () => {
      useHistoryUiStore.getState().unmarkSavedById(id);
      onDone();
      mutation.client.removeQueries({ queryKey: historyKeys.detail(id) });
      void mutation.client.invalidateQueries({ queryKey: historyKeys.lists });
      toast.success('Record deleted');
    });
  }
  return { ...mutation, remove };
}
