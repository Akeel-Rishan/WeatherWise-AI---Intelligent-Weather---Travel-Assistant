import { WeatherIcon } from '@/components/weather/weather-icon';
import { toCurrentView } from '@/lib/chat/card-adapters';
import type { CardOf } from '@/types/chat';
import { CardReadings, ChatCard } from './chat-card';
export function CurrentCard({ card }: { card: CardOf<'current'> }) {
  const model = toCurrentView(card);
  return (
    <ChatCard card={card} summary={model.temperature + ', ' + model.condition.label}>
      <div className="flex items-center gap-3">
        <WeatherIcon condition={model.condition} decorative size="lg" className="text-brand-text" />
        <div>
          <p className="text-2xl font-semibold tabular-nums">{model.temperature}</p>
          <p className="text-sm text-content-muted">{model.condition.label}</p>
        </div>
      </div>
      <CardReadings readings={model.readings} />
    </ChatCard>
  );
}
