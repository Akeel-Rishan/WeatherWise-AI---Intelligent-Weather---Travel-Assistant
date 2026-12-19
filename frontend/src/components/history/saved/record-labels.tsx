import { MapPin } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { getCountryFlagEmoji } from '@/lib/format-location';
import {
  countryCodeFor,
  isDegraded,
  locationSecondary,
  unitSymbol,
} from '@/lib/history/format-record';
import type { SavedRecordSummary } from '@/types/history';

import { IntegrityBadge } from './integrity-badge';
import { ProvisionalBadge } from './provisional-badge';

export function RecordBadges({ record }: { record: SavedRecordSummary }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge variant="outline" className="bg-accent text-accent-foreground">
        {unitSymbol(record.unit)}
      </Badge>
      {record.containsProvisionalData && <ProvisionalBadge />}
      {isDegraded(record) && <IntegrityBadge />}
    </div>
  );
}

export function RecordPlace({
  record,
  link = false,
  heading = false,
}: {
  record: SavedRecordSummary;
  link?: boolean;
  heading?: boolean;
}) {
  const { location } = record;
  const subtitle = locationSecondary(location);
  const flag = getCountryFlagEmoji(countryCodeFor(location.country));
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-lg border bg-accent text-brand-text"
      >
        {flag ?? <MapPin className="size-4" />}
      </span>
      <div className="min-w-0">
        {heading ? (
          <h2 className="text-2xl font-semibold wrap-break-word tracking-tight">{location.name}</h2>
        ) : link ? (
          <Link
            prefetch={false}
            href={`/history/saved/${record.id}`}
            className="block min-w-0 truncate rounded-sm font-semibold after:absolute after:inset-0 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`View ${location.name}`}
          >
            {location.name}
          </Link>
        ) : (
          <span className="font-semibold">{location.name}</span>
        )}
        {subtitle && (
          <p className="truncate text-xs text-content-muted" title={subtitle}>
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
