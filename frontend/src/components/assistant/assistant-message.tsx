import { Sparkles } from 'lucide-react';
import { memo } from 'react';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { unitSymbol } from '@/lib/chat/card-adapters';
import type { ChatMessage } from '@/lib/chat/message-model';
import type { Card, ClarificationOption, ChatResponse } from '@/types/chat';
import { ClarificationChips } from './clarification-chips';
import { DegradedNotice } from './degraded-notice';
import { MessageDetails } from './message-details';
import { MessageText } from './message-text';
import { MessageTime } from './message-time';
import { SuggestionChips } from './suggestion-chips';
import { CurrentCard } from './cards/current-card';
import { ForecastCard } from './cards/forecast-card';
import { HourlyCard } from './cards/hourly-card';
import { HistoricalCard } from './cards/historical-card';
import { SavedCard } from './cards/saved-card';
import { ActivityCard } from './cards/activity-card';
import { ComparisonCard } from './cards/comparison-card';
import { TripCard } from './cards/trip-card';

function WeatherCard({ card }: { card: Card }) {
  switch (card.type) {
    case 'current':
      return <CurrentCard card={card} />;
    case 'forecast':
      return <ForecastCard card={card} />;
    case 'hourly':
      return <HourlyCard card={card} />;
    case 'historical':
      return <HistoricalCard card={card} />;
    case 'saved':
      return <SavedCard card={card} />;
    case 'activity':
      return <ActivityCard card={card} />;
    case 'comparison':
      return <ComparisonCard card={card} />;
    case 'trip':
      return <TripCard card={card} />;
  }
}
export const AssistantMessage = memo(function AssistantMessage({
  message,
  active,
  last,
  selected,
  unit,
  onSelect,
  onSend,
}: {
  message: Extract<ChatMessage, { role: 'assistant' }>;
  active: boolean;
  last: boolean;
  selected?: string;
  unit: ChatResponse['interpretation']['unit'];
  onSelect: (option: ClarificationOption) => void;
  onSend: (text: string) => void;
}) {
  const { response } = message;
  const { clarification } = response;
  const blocked = response.mode === 'blocked';
  return (
    <article
      aria-label="Assistant replied"
      className="group flex min-w-0 max-w-[90%] items-start gap-2 sm:max-w-[95%] sm:gap-3"
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-primary/20 bg-linear-to-br from-primary/15 to-brand-cyan/20 text-brand-text sm:size-8">
        <Sparkles aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="space-y-3 rounded-2xl rounded-tl-md border bg-card p-2.5 shadow-xs sm:p-4">
          <DegradedNotice response={response} />
          <MessageText text={response.reply.text} />
          {!blocked && clarification && (
            <ClarificationChips
              {...clarification}
              disabled={!active}
              selected={selected}
              onSelect={onSelect}
            />
          )}
          {!blocked &&
            response.cards.map((card, index) => (
              <SectionErrorBoundary key={index} label="weather card">
                <WeatherCard card={card} />
              </SectionErrorBoundary>
            ))}
          {response.interpretation.unit !== unit && (
            <p className="text-xs text-content-muted">
              Shown in {unitSymbol(response.interpretation.unit)}
            </p>
          )}
          <MessageDetails response={response} />
          {!blocked && active && (
            <SuggestionChips suggestions={response.suggestions} onSend={onSend} />
          )}
        </div>
        <MessageTime timestamp={message.createdAt} visible={last} />
      </div>
    </article>
  );
});
