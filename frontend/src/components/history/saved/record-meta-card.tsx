import { Card } from '@/components/ui/card';
import { formatCoordinates } from '@/lib/format-location';
import { historicalAttribution, savedTimezoneOffset } from '@/lib/history/record-adapter';
import { formatUtcOffset } from '@/lib/local-time';
import type { SavedRecordDetail } from '@/types/history';

import { RecordTimestamp } from './record-timestamp';

export function RecordMetaCard({
  record,
  highlight = false,
}: {
  record: SavedRecordDetail;
  highlight?: boolean;
}) {
  const { location } = record;
  const offset = savedTimezoneOffset(location.timezone, record.fetchedAt);
  return (
    <Card className="min-w-0 gap-3 rounded-2xl p-4 sm:p-5">
      <h3 className="text-base font-semibold">Record details</h3>
      <dl className="grid min-w-0 gap-x-4 gap-y-2 text-sm sm:grid-cols-2 xl:grid-cols-3">
        <div className="grid">
          <dt className="text-xs font-medium text-content-muted">Saved on</dt>
          <dd>
            <RecordTimestamp instant={record.createdAt} />
          </dd>
        </div>
        <div className="grid">
          <dt className="text-xs font-medium text-content-muted">Last updated</dt>
          <dd>
            <RecordTimestamp instant={record.updatedAt} />
          </dd>
        </div>
        <div className="grid">
          <dt className="text-xs font-medium text-content-muted">Weather data fetched</dt>
          <dd>
            <RecordTimestamp
              key={record.fetchedAt}
              instant={record.fetchedAt}
              highlight={highlight}
            />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-content-muted">Timezone</dt>
          <dd className="mt-1 wrap-break-word">
            {location.timezone ?? '—'}
            {offset !== null ? ` (${formatUtcOffset(offset)})` : ''}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-content-muted">Coordinates</dt>
          <dd className="mt-1 tabular-nums">
            {formatCoordinates(location.latitude, location.longitude)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-content-muted">Source</dt>
          <dd className="mt-1">{record.dataSource}</dd>
        </div>
      </dl>
      <a
        href="https://open-meteo.com/"
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-10 w-fit items-center text-xs text-brand-text underline underline-offset-2"
      >
        {historicalAttribution}
      </a>
    </Card>
  );
}
