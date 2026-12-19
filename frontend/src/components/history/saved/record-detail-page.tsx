'use client';

import { Pencil } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';

import { ErrorState } from '@/components/feedback/error-state';
import { StaleDataBanner } from '@/components/feedback/stale-data-banner';
import { ExplorerEmptyState } from '@/components/history/explorer-empty-state';
import { HistoricalReadings } from '@/components/history/historical-readings';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useSavedRecordsBackLink } from '@/hooks/use-history-list-state';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { useRefreshRecord } from '@/hooks/use-refresh-record';
import { useSavedRecord } from '@/hooks/use-saved-record';
import { errorView } from '@/lib/errors';
import { formatRecordRange } from '@/lib/history/format-record';
import { toHistoricalResult } from '@/lib/history/record-adapter';
import type { SavedRecordDetail } from '@/types/history';

import { DeleteRecordDialog } from './delete-record-dialog';
import { EditRecordDialog } from './edit-record-dialog';
import { RecordDegradedNotice } from './record-degraded-notice';
import { RecordDetailHeader, SavedRecordsBackLink } from './record-detail-header';
import { RecordDetailSkeleton } from './record-detail-skeleton';
import { RecordMetaCard } from './record-meta-card';
import { RecordNotFound } from './record-not-found';
import { useRecordBusy } from './record-row-actions';
import { RefreshButton } from './refresh-button';
import { savedStack } from './saved-layout';

export function RecordDetailPage({ id }: { id: string }) {
  const back = useSavedRecordsBackLink();
  const query = useSavedRecord(id);
  const online = useOnlineStatus();
  const delayed = useDelayedLoading(online && query.isPending && !query.notFound);
  const retry = () => void query.refetch();
  if (query.notFound) return <RecordNotFound href={back} />;
  return (
    <div className={savedStack}>
      <SavedRecordsBackLink href={back} />
      {Boolean(query.error) &&
        online &&
        (query.data ? (
          <StaleDataBanner error={query.error} onRetry={retry} isRetrying={query.isFetching} />
        ) : (
          <ErrorState
            variant="card"
            error={query.error}
            onRetry={retry}
            isRetrying={query.isFetching}
          />
        ))}
      {!online && !query.data && (
        <ErrorState
          variant="card"
          error={errorView('offline', {
            title: 'Saved record unavailable offline',
            message: 'Reconnect to load this record.',
          })}
        />
      )}
      {!query.data && query.summary && <RecordDetailHeader record={query.summary} loading />}
      {!query.data && delayed && (
        <RecordDetailSkeleton withHeader={!query.summary} rows={query.summary?.days} />
      )}
      {query.data && <RecordDetailContent record={query.data} back={back} />}
    </div>
  );
}

export function RecordDetailContent({ record, back }: { record: SavedRecordDetail; back: string }) {
  const router = useRouter();
  const online = useOnlineStatus();
  const adapted = useMemo(() => toHistoricalResult(record), [record]);
  const refresh = useRefreshRecord(record);
  const busy = useRecordBusy(record.id);
  const [dialog, setDialog] = useState<'edit' | 'notes' | 'delete'>();
  const [highlight, setHighlight] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const fetchedAgain = () => setHighlight(true);
  const close = () => setDialog(undefined);
  const restore = () => trigger.current?.focus({ preventScroll: true });

  return (
    <>
      <title>{`${record.location.name} · ${formatRecordRange(record.startDate, record.endDate)} · WeatherWise AI`}</title>
      <RecordDetailHeader
        record={record}
        blocked={busy}
        offline={!online}
        onRefreshExport={() => void refresh.refresh(fetchedAgain)}
        onEdit={(event) => {
          trigger.current = event.currentTarget;
          setDialog('edit');
        }}
        onDelete={(event) => {
          trigger.current = event.currentTarget;
          setDialog('delete');
        }}
        refresh={
          <RefreshButton
            pending={refresh.pending}
            blocked={busy}
            onRefresh={() => void refresh.refresh(fetchedAgain)}
          />
        }
      />
      <RecordMetaCard record={record} highlight={highlight} />
      <Card className="min-w-0 gap-2 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Notes</h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={!online ? 0 : undefined} className="inline-flex">
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 text-brand-text"
                  disabled={!online || busy}
                  onClick={(event) => {
                    trigger.current = event.currentTarget;
                    setDialog('notes');
                  }}
                >
                  <Pencil aria-hidden />
                  {record.notes ? 'Edit notes' : 'Add notes'}
                </Button>
              </span>
            </TooltipTrigger>
            {!online && <TooltipContent>Reconnect to edit notes.</TooltipContent>}
          </Tooltip>
        </div>
        <p className="text-sm wrap-break-word whitespace-pre-wrap text-content-muted">
          {record.notes || 'No notes.'}
        </p>
      </Card>
      {adapted.degraded ? (
        <RecordDegradedNotice
          action={
            <RefreshButton
              pending={refresh.pending}
              blocked={busy}
              onRefresh={() => void refresh.refresh(fetchedAgain)}
            />
          }
        />
      ) : adapted.result.stats.coverage.daysWithData > 0 ? (
        <HistoricalReadings result={adapted.result} />
      ) : (
        <ExplorerEmptyState empty />
      )}
      {(dialog === 'edit' || dialog === 'notes') && (
        <EditRecordDialog
          record={record}
          notesFirst={dialog === 'notes'}
          onClose={close}
          onRestore={restore}
        />
      )}
      {dialog === 'delete' && (
        <DeleteRecordDialog
          record={record}
          onClose={close}
          onRestore={restore}
          onDeleted={() => {
            trigger.current = null;
            close();
            router.replace(back);
          }}
        />
      )}
    </>
  );
}
