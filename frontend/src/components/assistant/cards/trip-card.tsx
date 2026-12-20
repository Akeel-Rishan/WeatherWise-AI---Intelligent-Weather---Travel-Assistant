import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ModeBadge } from '@/components/trip/slot-cell';
import { toTripView } from '@/lib/chat/card-adapters';
import { periods, titleCase } from '@/lib/trip/format';
import { slotIds } from '@/types/trip';
import type { CardOf } from '@/types/chat';
import { ChatCard } from './chat-card';
export function TripCard({ card }: { card: CardOf<'trip'> }) {
  const view = toTripView(card);
  const { trip, rain, considerations, warnings, disclaimer } = card.data;
  return (
    <ChatCard card={card} summary={trip.label}>
      <p className="text-sm font-semibold">
        {trip.tripType.label} · {trip.label}
      </p>
      <ol className="grid gap-2">
        {view.days.map((day) => (
          <li key={day.date} className="space-y-2 rounded-lg border p-2 text-sm">
            <p className="font-medium">
              Day {day.day} · {day.weekday}
            </p>
            <p className="text-xs text-content-muted">
              {day.temperature} · Rain {day.rain}
              {day.condition ? ' · ' + day.condition : ''}
            </p>
            <ul className="flex flex-wrap gap-x-3 gap-y-2">
              {slotIds.map((id) => (
                <li key={id} className="flex items-center gap-1.5 text-xs">
                  {periods[id]} <ModeBadge mode={day.slots[id].mode} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {view.essentials.length > 0 && (
        <p className="text-sm">
          <strong>Packing essentials</strong> · {view.essentials.join(', ')}
        </p>
      )}
      <p className="text-sm">Rain concern · {titleCase(rain.level)}</p>
      {considerations.slice(0, 2).map((item, i) => (
        <p key={i} className="text-xs text-content-muted">
          {item}
        </p>
      ))}
      {warnings.officialWarningsReminder && (
        <p className="text-xs text-danger-text">Check official local weather warnings.</p>
      )}
      <p className="text-xs text-content-muted">{disclaimer}</p>
      {view.href && (
        <div>
          <Button asChild variant="outline" className="min-h-11">
            <Link href={view.href}>Open in Trip plan</Link>
          </Button>
        </div>
      )}
    </ChatCard>
  );
}
