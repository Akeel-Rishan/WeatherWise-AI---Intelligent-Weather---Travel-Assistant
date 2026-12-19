import { MapPin } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import {
  formatCoordinates,
  formatPopulation,
  getCountryFlagEmoji,
  secondaryLabel,
} from '@/lib/format-location';
import { cn } from '@/lib/utils';
import { locationResultRowClass } from './location-search-skeleton';
import type { Location } from '@/types/location';

function HighlightedName({ name, match }: { name: string; match: string }) {
  const start = name.toLowerCase().indexOf(match.toLowerCase());
  if (!match || start < 0) return name;
  const end = start + match.length;
  return (
    <>
      {name.slice(0, start)}
      <mark className="rounded-sm bg-accent text-accent-foreground">{name.slice(start, end)}</mark>
      {name.slice(end)}
    </>
  );
}

export function LocationResultItem({
  location,
  id,
  active,
  query,
  recent,
  pending,
  onSelect,
  onActivate,
}: {
  location: Location;
  id: string;
  active: boolean;
  query: string;
  recent: boolean;
  pending: boolean;
  onSelect: () => void;
  onActivate: () => void;
}) {
  const flag = getCountryFlagEmoji(location.countryCode);
  const coordinates = formatCoordinates(location.latitude, location.longitude);
  const secondary = secondaryLabel(location);
  const isLandmark = location.source === 'nominatim';
  const detail =
    isLandmark || location.source === 'coordinates'
      ? coordinates
      : formatPopulation(location.population);
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      aria-disabled={pending || undefined}
      title={location.displayName}
      onMouseDown={(event) => event.preventDefault()}
      onPointerMove={onActivate}
      onClick={onSelect}
      className={cn(
        locationResultRowClass,
        'cursor-pointer text-sm',
        active ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
        recent && 'pr-12',
      )}
    >
      <span aria-hidden="true" className="grid w-6 shrink-0 place-items-center text-base">
        {flag ?? <MapPin className="size-4 text-content-muted" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold" title={location.name}>
          <HighlightedName name={location.name} match={query} />
        </span>
        {secondary && (
          <span className="block truncate text-xs text-content-muted" title={secondary}>
            {secondary}
          </span>
        )}
      </span>
      {(isLandmark || detail) && (
        <span className="flex max-w-[43%] shrink-0 flex-col items-end gap-0.5 text-xs text-content-muted">
          {isLandmark && (
            <Badge
              variant="secondary"
              className="max-w-full truncate px-1.5 py-0 text-[0.625rem] leading-4"
            >
              Landmark / address
            </Badge>
          )}
          {detail && (
            <span className="max-w-full truncate tabular-nums" title={detail}>
              {detail}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
