'use client';

import { LoaderCircle } from 'lucide-react';

import { ErrorState } from '@/components/feedback/error-state';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useDeleteRecord } from '@/hooks/use-delete-record';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { normalizeError } from '@/lib/errors';
import { formatRecordRange, unitSymbol } from '@/lib/history/format-record';
import type { SavedRecordSummary } from '@/types/history';

type DeleteDialogProps = {
  record: SavedRecordSummary;
  onClose: () => void;
  onRestore?: () => void;
};

export function DeleteRecordDialog({
  onDeleted,
  ...props
}: DeleteDialogProps & { onDeleted: () => void }) {
  const remove = useDeleteRecord(props.record.id);
  return (
    <DeleteRecordConfirmation
      {...props}
      error={remove.error}
      pending={remove.pending}
      onConfirm={() => void remove.remove(onDeleted)}
    />
  );
}

export function DeleteRecordConfirmation({
  record,
  onClose,
  onRestore,
  error,
  pending = false,
  onConfirm,
}: DeleteDialogProps & { error?: Error | null; pending?: boolean; onConfirm: () => void }) {
  const online = useOnlineStatus();
  const view = error ? normalizeError(error) : undefined;
  const deleteRecord = () => {
    if (online && !pending) onConfirm();
  };
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestore?.();
        }}
        onEscapeKeyDown={(event) => {
          if (pending) event.preventDefault();
        }}
        aria-busy={pending}
      >
        <AlertDialogTitle className="text-xl font-semibold">Delete this record?</AlertDialogTitle>
        <AlertDialogDescription className="grid gap-2 text-sm text-content-muted">
          <span className="font-medium text-foreground">
            {record.location.name} · {formatRecordRange(record.startDate, record.endDate)} ·{' '}
            {unitSymbol(record.unit)}
          </span>
          <span>This permanently removes the saved record. This can’t be undone.</span>
        </AlertDialogDescription>
        {view && (
          <ErrorState
            error={{ ...view, retryable: true }}
            variant="compact"
            titleLevel="h3"
            onRetry={online ? deleteRecord : undefined}
            isRetrying={pending}
          />
        )}
        {!online && <p className="text-sm text-content-muted">Reconnect to delete this record.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <AlertDialogCancel asChild>
            <Button type="button" variant="outline" className="min-h-11" disabled={pending}>
              Cancel
            </Button>
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            className="min-h-11"
            disabled={!online || pending || view?.kind === 'rate-limited'}
            onClick={deleteRecord}
          >
            {pending && <LoaderCircle aria-hidden className="motion-safe:animate-spin" />}
            {pending ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
