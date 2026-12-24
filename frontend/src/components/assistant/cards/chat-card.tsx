import { MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import { SavedDataBadge } from '@/components/weather/last-updated';
import { unitSymbol } from '@/lib/chat/card-adapters';
import type { Card } from '@/types/chat';
import { CardActions } from './card-actions';

export function ChatCard({
  card,
  summary,
  children,
}: {
  card: Card;
  summary?: string;
  children: ReactNode;
}) {
  const name = card.location?.displayName.text;
  const fetched = card.meta.fetchedAt
    ? new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(card.meta.fetchedAt),
      )
    : null;
  return (
    <section
      aria-label={[card.title, name, summary, card.meta.stale ? 'Saved data' : null]
        .filter(Boolean)
        .join(' · ')}
      className="min-w-0 overflow-hidden rounded-lg border bg-background/75"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b bg-muted/35 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">{card.title}</h2>
          {name && (
            <p
              className="flex min-w-0 items-center gap-1.5 text-xs text-content-muted"
              title={name}
            >
              <MapPin aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
              <span className="min-w-0 truncate">{name}</span>
            </p>
          )}
        </div>
        <span className="rounded-full border bg-card px-2 py-0.5 text-xs">
          {card.units?.temperature ?? unitSymbol(card.unit)}
        </span>
      </div>
      <div className="grid min-w-0 gap-3 p-4">
        {children}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-muted">
          {fetched && (
            <time dateTime={card.meta.fetchedAt ?? undefined} title={fetched}>
              Fetched {fetched}
            </time>
          )}
          {card.meta.stale && <SavedDataBadge absolute={fetched ?? 'a previous update'} />}
        </div>
        <div className="empty:hidden">
          <CardActions card={card} />
        </div>
      </div>
    </section>
  );
}
export function CardReadings({ readings }: { readings: string[][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 rounded-xl bg-muted/45 p-3 sm:grid-cols-3">
      {readings.map(([label, value]) => (
        <div className="min-w-0" key={label}>
          <dt className="text-xs text-content-muted">{label}</dt>
          <dd className="text-sm font-semibold break-words tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
