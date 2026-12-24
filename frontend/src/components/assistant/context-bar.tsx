import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { focusLocationSearch } from '@/lib/focus-location-search';
import type { Location } from '@/types/location';
import { unitSymbol } from '@/lib/chat/card-adapters';
import type { ChatRequest } from '@/types/chat';

export function ContextBar({
  location,
  unit,
}: {
  location: Location | null;
  unit: ChatRequest['context']['unit'];
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={focusLocationSearch}
        className="h-auto min-h-11 min-w-0 shrink justify-start rounded-lg bg-card whitespace-normal"
        title={location?.displayName}
      >
        <MapPin aria-hidden="true" strokeWidth={1.75} className="text-content-muted" />
        <span className="min-w-0 text-left wrap-anywhere">
          {location
            ? `Using: ${[location.name, location.country].filter(Boolean).join(', ')}`
            : 'No location selected. Name a place or pick one'}
        </span>
      </Button>
      <span
        className="shrink-0 rounded-md border bg-muted px-2.5 py-1 text-xs font-semibold tabular-nums"
        aria-label={unit === 'celsius' ? 'Celsius' : 'Fahrenheit'}
      >
        {unitSymbol(unit)}
      </span>
    </div>
  );
}
