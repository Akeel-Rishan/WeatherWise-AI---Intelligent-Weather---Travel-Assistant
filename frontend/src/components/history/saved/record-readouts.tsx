import { formatRecordRange, statsPreview } from '@/lib/history/format-record';
import type { SavedRecordSummary } from '@/types/history';

import { RecordTimestamp } from './record-timestamp';

export function RecordRange({ record }: { record: SavedRecordSummary }) {
  return (
    <div>
      <p className="font-medium whitespace-nowrap">
        {formatRecordRange(record.startDate, record.endDate)}
      </p>
      <p className="text-xs text-content-muted">
        {record.days} {record.days === 1 ? 'day' : 'days'}
      </p>
    </div>
  );
}

export function RecordTemperature({ record }: { record: SavedRecordSummary }) {
  const { avg, min, max } = statsPreview(record);
  return (
    <div className="tabular-nums">
      <p className="text-base font-semibold">{avg}</p>
      <p className="whitespace-nowrap text-xs text-content-muted">
        <abbr title="Low" className="no-underline">
          L
        </abbr>{' '}
        {min} /{' '}
        <abbr title="High" className="no-underline">
          H
        </abbr>{' '}
        {max}
      </p>
    </div>
  );
}

export function RecordRainfall({ record }: { record: SavedRecordSummary }) {
  const { rain } = statsPreview(record);
  const days = record.stats?.precipitation.rainyDays;
  return (
    <div className="tabular-nums">
      <p className="font-semibold">{rain}</p>
      <p className="whitespace-nowrap text-xs text-content-muted">
        {days == null ? '—' : `${days} rainy ${days === 1 ? 'day' : 'days'}`}
      </p>
    </div>
  );
}

export function RecordSavedTime({
  record,
  showLabel = false,
}: {
  record: SavedRecordSummary;
  showLabel?: boolean;
}) {
  return (
    <div className="grid content-center text-xs whitespace-nowrap text-content-muted">
      <RecordTimestamp instant={record.createdAt} label={showLabel ? 'Saved' : undefined} />
      {record.updatedAt !== record.createdAt && (
        <RecordTimestamp instant={record.updatedAt} label="Updated" />
      )}
    </div>
  );
}
