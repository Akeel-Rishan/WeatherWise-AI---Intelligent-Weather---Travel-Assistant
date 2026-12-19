import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { SavedRecordSummary } from '@/types/history';

import { RecordBadges, RecordPlace } from './record-labels';
import { RecordRainfall, RecordRange, RecordSavedTime, RecordTemperature } from './record-readouts';
import { RecordRowActions, useRecordBusy, type OpenRecordDialog } from './record-row-actions';
import { cardRowSize } from './saved-layout';

export function RecordCard({
  record,
  onDialog,
}: {
  record: SavedRecordSummary;
  onDialog: OpenRecordDialog;
}) {
  const busy = useRecordBusy(record.id);
  return (
    <Card
      aria-busy={busy || undefined}
      className={cn(
        cardRowSize,
        'relative min-w-0 gap-2 rounded-2xl p-4 text-sm hover:bg-accent/30',
        busy && 'opacity-65',
      )}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <RecordPlace record={record} link />
        <RecordRowActions record={record} onDialog={onDialog} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <RecordRange record={record} />
        <RecordBadges record={record} />
      </div>
      <div className="grid grid-cols-2 gap-2 border-y py-2">
        <div>
          <p className="text-xs text-content-muted">Temperature</p>
          <RecordTemperature record={record} />
        </div>
        <div>
          <p className="text-xs text-content-muted">Rainfall</p>
          <RecordRainfall record={record} />
        </div>
      </div>
      <p className="truncate text-content-muted" title={record.notes ?? undefined}>
        Notes · {record.notes ?? '—'}
      </p>
      <RecordSavedTime record={record} showLabel />
    </Card>
  );
}
