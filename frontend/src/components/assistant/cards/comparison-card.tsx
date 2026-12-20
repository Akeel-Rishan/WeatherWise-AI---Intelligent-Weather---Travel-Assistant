import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SuitabilityBadge } from '@/components/planner/score-gauge';
import { strengthText } from '@/components/compare/winner-card';
import { toComparisonView } from '@/lib/chat/card-adapters';
import type { CardOf } from '@/types/chat';
import { ChatCard } from './chat-card';

export function ComparisonCard({ card }: { card: CardOf<'comparison'> }) {
  const view = toComparisonView(card);
  return (
    <ChatCard card={card} summary={card.data.range.label}>
      {view.winner && (
        <p className="wrap-anywhere font-semibold">
          {strengthText[view.winner.strength]} · {view.winner.name.text}
        </p>
      )}
      <p className="text-sm text-content-muted">
        {card.data.activity.label} · {card.data.range.startDate} to {card.data.range.endDate}
      </p>
      <ol className="grid gap-2">
        {view.rows.map((row) => (
          <li className="space-y-2 rounded-lg border p-2" key={row.index}>
            <p className="wrap-anywhere text-sm font-medium">
              {row.rank ? '#' + row.rank + ' · ' : ''}
              {row.name.text}
            </p>
            {row.status === 'ok' ? (
              <>
                <div className="flex flex-wrap gap-2 text-sm">
                  <span className="font-semibold">{row.tripScore}/100</span>
                  <SuitabilityBadge label={row.label} />
                </div>
                <div
                  className="h-1.5 rounded-full bg-muted"
                  aria-hidden
                  data-compare-index={row.index}
                >
                  <div
                    className="h-full rounded-full [background:var(--compare-color)]"
                    style={{ width: row.tripScore + '%' }}
                  />
                </div>
                <p className="text-xs text-content-muted">
                  Average {row.temperature} · Peak rain {row.rain}
                </p>
              </>
            ) : (
              <p className="text-xs text-content-muted">
                {row.status === 'unavailable' ? 'Weather data unavailable' : 'Not enough data'}
              </p>
            )}
          </li>
        ))}
      </ol>
      {view.officialWarningsReminder && (
        <p className="text-xs text-danger-text">Check official local weather warnings.</p>
      )}
      <p className="text-xs text-content-muted">{card.data.disclaimer}</p>
      <div>
        <Button asChild variant="outline" className="min-h-11">
          <Link href={view.href}>
            Open in Compare <ArrowUpRight aria-hidden />
          </Link>
        </Button>
      </div>
    </ChatCard>
  );
}
