'use client';

import { MapPin } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { focusLocationSearch } from '@/lib/focus-location-search';
import { getCountryFlagEmoji, secondaryLabel } from '@/lib/format-location';
import type { Location } from '@/types/location';
import { locationChipClass } from './location-search-skeleton';

export function SelectedLocationBadge({ location }: { location: Location }) {
  const flag = getCountryFlagEmoji(location.countryCode);
  const secondary = secondaryLabel(location);
  return (
    <Button
      type="button"
      variant="secondary"
      className={locationChipClass}
      onClick={focusLocationSearch}
      title={location.displayName}
      aria-label={`Search locations. Selected: ${location.displayName}`}
    >
      <span aria-hidden="true" className="grid w-5 shrink-0 place-items-center text-base">
        {flag ?? <MapPin />}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{location.name}</span>
        {secondary && (
          <span className="block truncate text-xs text-content-muted">{secondary}</span>
        )}
      </span>
    </Button>
  );
}
