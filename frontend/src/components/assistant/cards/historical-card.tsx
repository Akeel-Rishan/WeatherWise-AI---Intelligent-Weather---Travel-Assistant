import { toHistoricalView } from '@/lib/chat/card-adapters';
import type { CardOf } from '@/types/chat';
import { CardReadings, ChatCard } from './chat-card';
export function HistoricalCard({ card }: { card: CardOf<'historical'> }) {
  const view = toHistoricalView(card);
  return (
    <ChatCard card={card}>
      <p className="text-xs font-semibold tabular-nums">{view.displayRange}</p>
      {view.summary && <p className="text-sm leading-relaxed wrap-anywhere">{view.summary}</p>}
      <CardReadings readings={view.readings} />
      {view.provisionalDays > 0 && (
        <p className="text-xs text-content-muted">
          Preliminary model data for {view.provisionalDays}{' '}
          {view.provisionalDays === 1 ? 'day' : 'days'}.
        </p>
      )}
    </ChatCard>
  );
}
