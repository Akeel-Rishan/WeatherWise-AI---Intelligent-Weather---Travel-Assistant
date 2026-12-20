import { WeatherIcon } from '@/components/weather/weather-icon';
import { toForecastView } from '@/lib/chat/card-adapters';
import type { CardOf } from '@/types/chat';
import { ChatCard } from './chat-card';
export function ForecastCard({ card }: { card: CardOf<'forecast'> }) {
  return (
    <ChatCard card={card}>
      <ul className="divide-y">
        {toForecastView(card).map((day) => (
          <li
            key={day.date}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2 first:pt-0 last:pb-0"
          >
            <div className="flex min-w-0 items-center gap-2">
              <WeatherIcon condition={day.condition} decorative className="text-brand-text" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {day.label}{' '}
                  <span className="font-normal text-content-muted">{day.dateLabel}</span>
                </p>
                <p className="truncate text-xs text-content-muted" title={day.condition.label}>
                  {day.condition.label}
                </p>
              </div>
            </div>
            <div className="text-right text-xs tabular-nums">
              <p className="font-semibold">
                {day.high} / {day.low}
              </p>
              <div className="relative my-1 h-1 rounded-full bg-muted" aria-hidden>
                <span
                  className="absolute h-full rounded-full bg-linear-to-r from-brand-cyan to-weather-sunny"
                  style={{ left: day.start + '%', width: day.span + '%' }}
                />
              </div>
              <p className="text-content-muted">
                {day.rain} rain · {day.mm}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </ChatCard>
  );
}
