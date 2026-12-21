import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { focusLocationSearch } from '@/lib/focus-location-search';
import { getCountryFlagEmoji } from '@/lib/format-location';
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
  const flag = location?.countryCode ? getCountryFlagEmoji(location.countryCode) : null;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={focusLocationSearch}
        className="h-auto min-h-11 min-w-0 shrink justify-start rounded-full whitespace-normal"
        title={location?.displayName}
      >
        {flag ? <span aria-hidden="true">{flag}</span> : <MapPin aria-hidden="true" />}
        <span className="min-w-0 text-left wrap-anywhere">
          {location
            ? `Using: ${[location.name, location.country].filter(Boolean).join(', ')}`
            : 'No location selected. Name a place or pick one'}
        </span>
      </Button>
      <span
        className="shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold"
        aria-label={unit === 'celsius' ? 'Celsius' : 'Fahrenheit'}
      >
        {unitSymbol(unit)}
      </span>
    </div>
  );
}
