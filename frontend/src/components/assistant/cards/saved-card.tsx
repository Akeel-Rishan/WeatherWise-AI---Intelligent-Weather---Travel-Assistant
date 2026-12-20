import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { toSavedView } from '@/lib/chat/card-adapters';
import type { CardOf } from '@/types/chat';
import { ChatCard } from './chat-card';
export function SavedCard({ card }: { card: CardOf<'saved'> }) {
  const records = toSavedView(card);
  return (
    <ChatCard card={card}>
      {records.length === 0 ? (
        <p className="text-sm text-content-muted">No matching saved records.</p>
      ) : (
        <ul className="divide-y">
          {records.map((record) => (
            <li key={record.id} className="grid gap-1 py-2 first:pt-0">
              <Link
                className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-text underline-offset-4 hover:underline"
                href={'/history/saved/' + record.id}
              >
                <span className="min-w-0 truncate" title={record.title}>
                  {record.title}
                </span>
                <ArrowUpRight aria-hidden className="size-4 shrink-0" />
              </Link>
              <p className="text-xs text-content-muted">
                {record.date} · {record.unit}
              </p>
              {record.summary && <p className="text-sm wrap-anywhere">{record.summary}</p>}
              {record.notes &&
                (record.notes.length > 100 ? (
                  <details className="text-sm">
                    <summary className="min-h-11 cursor-pointer py-2 text-brand-text">
                      Notes · {record.notes.slice(0, 75)}…
                    </summary>
                    <p className="wrap-anywhere whitespace-pre-wrap">{record.notes}</p>
                  </details>
                ) : (
                  <p className="text-sm wrap-anywhere whitespace-pre-wrap">{record.notes}</p>
                ))}
            </li>
          ))}
        </ul>
      )}
    </ChatCard>
  );
}
