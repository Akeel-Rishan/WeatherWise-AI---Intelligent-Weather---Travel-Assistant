import { Check } from 'lucide-react';
import type { Comparison, Destination } from '@/types/compare';
import { PlaceHeading } from './ranking-list';

export function MetricCell({
  row,
  place,
}: {
  row: Comparison['rows'][number];
  place: Destination;
}) {
  const value = row.values.find((v) => v.destinationIndex === place.index);
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
        <span>{value?.display ?? '—'}</span>
        {row.bestIndexes.includes(place.index) && (
          <span className="inline-flex items-center gap-1 rounded-full border bg-accent px-1.5 text-xs font-medium">
            <Check aria-hidden className="size-3" />
            Best
          </span>
        )}
      </div>
      {value?.detail && <div className="text-xs text-content-muted">{value.detail}</div>}
      {row.id === 'tripScore' && !value?.detail && (
        <div className="text-xs text-content-muted">{place.labelText}</div>
      )}
    </div>
  );
}

export function DestinationCard({ place, rows }: { place: Destination; rows: Comparison['rows'] }) {
  return (
    <article className="min-w-0 rounded-xl border p-3">
      <h3 className="mb-3 font-semibold">
        <PlaceHeading place={place} />
      </h3>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {rows.map((row) => (
          <div className="min-w-0 space-y-1" key={row.id}>
            <dt className="text-xs text-content-muted">{row.label}</dt>
            <dd>
              <MetricCell place={place} row={row} />
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
