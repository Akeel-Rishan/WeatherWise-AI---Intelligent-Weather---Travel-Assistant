'use client';

import { toast } from 'sonner';

import { updateSavedRecord } from '@/lib/api/history';
import { getQuerySignature } from '@/lib/historical/save-signature';
import { requiresRefetch } from '@/lib/history/record-diff';
import { historyKeys } from '@/lib/query-keys';
import { useHistoryUiStore } from '@/stores/history-ui-store';
import { ApiError } from '@/types/api';
import type { SavedRecordSummary, UpdateSavedRecord } from '@/types/history';

import { useRecordMutation } from './use-record-mutation';

export function useUpdateRecord(original: SavedRecordSummary) {
  const { id } = original;
  const mutation = useRecordMutation(id, (patch: UpdateSavedRecord) =>
    updateSavedRecord(id, patch),
  );
  const { client } = mutation;
  const detailKey = historyKeys.detail(id);

  function update(patch: UpdateSavedRecord, onDone: () => void, onMissing: () => void) {
    return mutation.run(
      patch,
      (record) => {
        void client.cancelQueries({ queryKey: detailKey });
        client.setQueryData(detailKey, record);
        void client.invalidateQueries({ queryKey: historyKeys.lists });
        useHistoryUiStore.getState().replaceSavedSignature(
          id,
          getQuerySignature({
            lat4: record.location.latitude,
            lon4: record.location.longitude,
            startDate: record.startDate,
            endDate: record.endDate,
            unit: record.unit,
          }),
        );
        toast.success(
          requiresRefetch(patch, original)
            ? 'Record updated and weather data refreshed'
            : 'Record updated',
        );
        onDone();
      },
      (error) => {
        if (error instanceof ApiError && error.status === 404) {
          useHistoryUiStore.getState().unmarkSavedById(id);
          void client.invalidateQueries({ queryKey: historyKeys.lists });
          void client.invalidateQueries({ queryKey: detailKey });
          toast.error('Saved record not found. It may have been deleted.');
          onMissing();
        }
      },
    );
  }
  return { ...mutation, update };
}
