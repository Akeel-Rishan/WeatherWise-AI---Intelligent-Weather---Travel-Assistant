'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

import { createSavedRecord } from '@/lib/api/history';
import { roundCoordinate } from '@/lib/format-location';
import { getQuerySignature } from '@/lib/historical/save-signature';
import { historyKeys } from '@/lib/query-keys';
import { useHistoryUiStore } from '@/stores/history-ui-store';
import { ApiError } from '@/types/api';
import type { CreateSavedRecord } from '@/types/history';

const duplicate = z.object({ existingId: z.uuid() });

export function useSaveRecord() {
  const client = useQueryClient();
  const router = useRouter();
  const active = useRef(false);
  const mutation = useMutation({
    mutationFn: (body: CreateSavedRecord) => createSavedRecord(body),
    retry: false,
    // A user-initiated save reports an offline error instead of waiting with a modal open.
    networkMode: 'always',
  });

  const action = { label: 'View saved records', onClick: () => router.push('/history/saved') };

  async function save(input: CreateSavedRecord, onSaved: () => void) {
    if (active.current) return;
    active.current = true;
    const location = {
      ...input.location,
      latitude: roundCoordinate(input.location.latitude),
      longitude: roundCoordinate(input.location.longitude),
    };
    const body = { ...input, location, notes: input.notes?.replace(/\p{Cc}/gu, '').trim() || null };
    const signature = getQuerySignature({
      lat4: location.latitude,
      lon4: location.longitude,
      startDate: body.startDate,
      endDate: body.endDate,
      unit: body.unit,
    });
    function mark(id: string) {
      useHistoryUiStore.getState().markSaved(signature, id);
      void client.invalidateQueries({ queryKey: historyKeys.all });
      mutation.reset();
      onSaved();
    }
    try {
      const record = await mutation.mutateAsync(body);
      mark(record.id);
      toast.success('Saved to history', { action });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const match = duplicate.safeParse(error.details);
        if (match.success) {
          mark(match.data.existingId);
          toast.info(
            'Already saved. This location, date range and unit are already in your history.',
            { action },
          );
        } else {
          toast.error(error.message);
        }
      }
    } finally {
      active.current = false;
    }
  }

  return { save, reset: mutation.reset, pending: mutation.isPending, error: mutation.error };
}
