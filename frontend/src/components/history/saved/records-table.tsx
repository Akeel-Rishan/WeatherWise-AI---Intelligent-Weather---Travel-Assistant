import { Card } from '@/components/ui/card';
import type { ListParams } from '@/lib/history/list-params';
import { cn } from '@/lib/utils';
import type { SavedRecordSummary } from '@/types/history';

import { RecordBadges, RecordPlace } from './record-labels';
import { RecordRainfall, RecordRange, RecordSavedTime, RecordTemperature } from './record-readouts';
import { RecordRowActions, useRecordBusy, type OpenRecordDialog } from './record-row-actions';
import { tableRowSize } from './saved-layout';
import { SortableHeader } from './sortable-header';

function RecordRow({
  record,
  onDialog,
}: {
  record: SavedRecordSummary;
  onDialog: OpenRecordDialog;
}) {
  const busy = useRecordBusy(record.id);
  return (
    <tr
      aria-busy={busy || undefined}
      className={cn(
        tableRowSize,
        'relative border-t bg-card hover:bg-accent/30 focus-within:bg-accent/30',
        busy && 'opacity-65',
      )}
    >
      <th scope="row" className="max-w-56 space-y-1 px-3 py-2 text-left font-normal">
        <RecordPlace record={record} link />
        <RecordBadges record={record} />
      </th>
      <td className="px-3 py-2">
        <RecordRange record={record} />
      </td>
      <td className="px-3 py-2">
        <RecordTemperature record={record} />
      </td>
      <td className="px-3 py-2">
        <RecordRainfall record={record} />
      </td>
      <td className="max-w-40 px-3 py-2">
        <p className="truncate text-content-muted" title={record.notes ?? undefined}>
          {record.notes ?? '—'}
        </p>
      </td>
      <td className="px-3 py-1">
        <RecordSavedTime record={record} />
      </td>
      <td className="px-2 py-2 text-right">
        <RecordRowActions record={record} onDialog={onDialog} />
      </td>
    </tr>
  );
}

export function RecordsTable({
  records,
  sort,
  onSort,
  onDialog,
}: {
  records: SavedRecordSummary[];
  sort: ListParams;
  onSort: (field: ListParams['sortBy']) => void;
  onDialog: OpenRecordDialog;
}) {
  return (
    <Card className="min-w-0 gap-0 overflow-hidden rounded-2xl py-0">
      <div
        role="region"
        aria-label="Saved records table scroll area"
        tabIndex={0}
        className="relative overflow-x-auto focus-visible:outline-ring"
      >
        <table className="w-full min-w-[49rem] text-left text-sm">
          <caption className="sr-only">Saved weather records</caption>
          <thead className="bg-muted/65 text-xs">
            <tr>
              <SortableHeader label="Location" field="locationName" sort={sort} onSort={onSort} />
              <SortableHeader
                label={sort.sortBy === 'endDate' ? 'Date range (end)' : 'Date range'}
                field={sort.sortBy === 'endDate' ? 'endDate' : 'startDate'}
                sort={sort}
                onSort={onSort}
              />
              <th scope="col" className="px-3">
                Temperature
              </th>
              <th scope="col" className="px-3">
                Rainfall
              </th>
              <th scope="col" className="px-3">
                Notes
              </th>
              <SortableHeader
                label={sort.sortBy === 'updatedAt' ? 'Updated' : 'Saved'}
                field={sort.sortBy === 'updatedAt' ? 'updatedAt' : 'createdAt'}
                sort={sort}
                onSort={onSort}
              />
              <th scope="col" className="px-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <RecordRow key={record.id} record={record} onDialog={onDialog} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
