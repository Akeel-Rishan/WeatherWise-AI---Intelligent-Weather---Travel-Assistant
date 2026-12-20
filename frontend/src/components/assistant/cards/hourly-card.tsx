import { WeatherIcon } from '@/components/weather/weather-icon';
import { toHourlyView } from '@/lib/chat/card-adapters';
import type { CardOf } from '@/types/chat';
import { CardReadings, ChatCard } from './chat-card';
export function HourlyCard({ card }: { card: CardOf<'hourly'> }) {
  const view = toHourlyView(card);
  return (
    <ChatCard card={card}>
      <div
        role="region"
        aria-label="Hourly weather readings"
        tabIndex={0}
        className="min-w-0 overflow-x-auto rounded-lg"
      >
        <ul className="flex w-max gap-2 pb-2">
          {view.rows.map((row, i) => (
            <li
              key={row.id + '-' + i}
              className="grid min-w-19 justify-items-center gap-1 rounded-xl border bg-muted/35 px-3 py-2 text-xs tabular-nums"
            >
              <span>{row.time}</span>
              <WeatherIcon condition={row.condition} size="sm" className="text-brand-text" />
              <strong>{row.temperature}</strong>
              <span className="text-content-muted">{row.rain} rain</span>
            </li>
          ))}
        </ul>
      </div>
      <CardReadings readings={view.summary} />
    </ChatCard>
  );
}
