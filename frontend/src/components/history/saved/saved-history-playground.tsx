'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { degradedRecord, provisionalRecord, savedColombo } from '@/test/fixtures/history/fixtures';
import { ApiError } from '@/types/api';

import { DeleteRecordConfirmation } from './delete-record-dialog';
import { EditRecordFormDialog } from './edit-record-dialog';
import { ListEmptyState } from './list-empty-state';
import { ListSkeleton } from './list-skeleton';
import { RecordDegradedNotice } from './record-degraded-notice';
import { RecordDetailHeader } from './record-detail-header';
import { RecordDetailSkeleton } from './record-detail-skeleton';
import { RecordNotFound } from './record-not-found';
import { RecordRowActions } from './record-row-actions';
import { savedStack } from './saved-layout';

const errors = {
  Validation: new ApiError(
    {
      code: 'VALIDATION_ERROR',
      message: 'Invalid request',
      details: [{ path: 'endDate', message: 'Choose an earlier end date' }],
    },
    400,
  ),
  Duplicate: new ApiError(
    { code: 'CONFLICT', message: 'Already saved', details: { existingId: savedColombo.id } },
    409,
  ),
  Conflict: new ApiError({ code: 'CONFLICT', message: 'Record could not be updated.' }, 409),
  Throttled: new ApiError(
    { code: 'RATE_LIMITED', message: 'Wait before retrying.', retryAfterSeconds: 5 },
    429,
  ),
  Upstream: new ApiError({ code: 'UPSTREAM_ERROR', message: 'Weather unavailable' }, 502),
  Timeout: new ApiError({ code: 'UPSTREAM_TIMEOUT', message: 'Weather lookup timed out' }, 504),
  Network: new ApiError({ code: 'NETWORK_ERROR', message: 'Disconnected' }),
};

export function SavedHistoryPlayground() {
  const [dialog, setDialog] = useState<keyof typeof errors | 'edit' | 'delete'>();
  const close = () => setDialog(undefined);
  return (
    <section aria-labelledby="playground-saved" className={savedStack}>
      <h2 id="playground-saved" className="text-lg font-semibold">
        Saved weather records
      </h2>
      <ListSkeleton toolbar count={2} />
      <ListEmptyState />
      <ListEmptyState filtered onClear={() => toast.info('Filters cleared')} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="min-h-11" onClick={() => setDialog('edit')}>
          Edit dialog
        </Button>
        <Button variant="outline" className="min-h-11" onClick={() => setDialog('delete')}>
          Delete dialog
        </Button>
        {Object.keys(errors).map((key) => (
          <Button
            key={key}
            variant="outline"
            className="min-h-11"
            onClick={() => setDialog(key as keyof typeof errors)}
          >
            {key} error
          </Button>
        ))}
        <RecordRowActions
          record={provisionalRecord}
          onDialog={(_, mode) => setDialog(mode)}
          preview
        />
      </div>
      <RecordDetailHeader record={degradedRecord} loading />
      <RecordDegradedNotice
        action={
          <Button variant="outline" disabled className="min-h-11">
            Refresh data
          </Button>
        }
      />
      <RecordDetailSkeleton withHeader={false} rows={3} />
      <RecordNotFound />
      {dialog && dialog !== 'delete' && (
        <EditRecordFormDialog
          record={savedColombo}
          error={dialog === 'edit' ? undefined : errors[dialog]}
          onClose={close}
          onUpdate={close}
        />
      )}
      {dialog === 'delete' && (
        <DeleteRecordConfirmation record={savedColombo} onClose={close} onConfirm={close} />
      )}
    </section>
  );
}
