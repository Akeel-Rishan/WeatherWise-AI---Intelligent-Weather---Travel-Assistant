import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SuitabilityBadge } from '@/components/planner/score-gauge';
import { suitability } from '@/lib/planner/labels';
import { buildPlannerParams } from '@/lib/planner/search-params';
import { toActivityView } from '@/lib/chat/card-adapters';
import { optionLocation } from '@/lib/chat/request';
import type { CardOf } from '@/types/chat';
import { ChatCard } from './chat-card';

const hazards: Record<string, string> = {
  thunderstorm: 'Thunderstorms',
  heavyRain: 'Heavy rain',
  strongGusts: 'Strong gusts',
  highUv: 'High UV',
  heat: 'Heat',
  lowVisibility: 'Low visibility',
};

export function ActivityCard({ card }: { card: CardOf<'activity'> }) {
  const view = toActivityView(card);
  const location = card.location ? optionLocation(card.location) : null;
  const params = buildPlannerParams({
    location,
    activity: card.data.activity.id,
    date: view.date,
    durationHours: card.data.activity.durationHours,
  });
  return (
    <ChatCard card={card} summary={view.title}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{view.title}</p>
          {view.date && <p className="text-xs text-content-muted">{view.date}</p>}
        </div>
        <SuitabilityBadge label={view.label} />
      </div>
      <p className="text-sm font-semibold">
        {view.time ?? 'No suitable window'}
        {view.score === null ? '' : ' · ' + view.score + '/100'}
      </p>
      {view.reasons.length > 0 && (
        <ul className="space-y-1 text-xs text-content-muted">
          {view.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      {view.blocks.length > 0 && (
        <ul aria-label="Activity blocks" className="grid gap-2 rounded-lg border p-2">
          {view.blocks.map((block) => (
            <li key={block.time} className="grid gap-1 rounded-md p-1">
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                <span className="font-medium">{block.time}</span>
                <SuitabilityBadge label={block.label} />
              </div>
              <p className="text-xs tabular-nums">
                {block.score === null ? '—' : block.score + '/100'}
                {block.note ? ' · ' + block.note : ''}
              </p>
              {block.score !== null && (
                <div
                  aria-hidden="true"
                  className="h-1.5 rounded-full bg-muted"
                  data-suitability={suitability[block.label].tone}
                >
                  <div
                    className="h-full rounded-full [background:var(--score-color)]"
                    style={{ width: block.score + '%' }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {view.hazards.length > 0 && (
        <p className="text-xs text-content-muted">
          {view.hazards
            .map((hazard) => hazards[hazard])
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      {view.warning && (
        <p className="text-xs font-semibold text-danger-text">
          Check official local weather warnings.
        </p>
      )}
      <p className="text-xs text-content-muted">{card.data.disclaimer}</p>
      <div>
        <Button asChild variant="outline" className="min-h-11">
          <Link href={'/travel-planner?' + params}>
            Open in planner <ArrowUpRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </ChatCard>
  );
}
