import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Location } from '@/types/location';

import { LocationResultItem } from './location-result-item';

export type LocationSection = {
  kind: 'results' | 'recent' | 'popular';
  title: string;
  locations: Location[];
};

export function LocationResultsList({
  id,
  sections,
  activeIndex,
  query,
  busy,
  pending,
  onActivate,
  onSelect,
  onRemove,
  onClear,
}: {
  id: string;
  sections: LocationSection[];
  activeIndex: number;
  query: string;
  busy: boolean;
  pending: boolean;
  onActivate: (index: number) => void;
  onSelect: (location: Location) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  const recents = sections[0]?.kind === 'recent' ? sections[0].locations : [];
  let nextIndex = 0;
  return (
    <div className="relative">
      <div
        id={id}
        role="listbox"
        aria-label="Locations"
        aria-busy={busy}
        hidden={!sections.length && !busy}
        className={cn(busy && 'opacity-60')}
      >
        {sections.map(({ kind, title, locations }) => (
          <div key={kind} role="group" aria-labelledby={`${id}-${kind}`}>
            <p
              id={`${id}-${kind}`}
              className={cn(
                'flex min-h-8 items-center px-2.5 text-xs font-semibold text-content-muted',
                kind === 'recent' && 'h-11 pr-20',
              )}
            >
              {title}
            </p>
            {locations.map((location) => {
              const index = nextIndex++;
              return (
                <LocationResultItem
                  key={location.id}
                  location={location}
                  id={`${id}-option-${index}`}
                  active={index === activeIndex}
                  query={query}
                  recent={kind === 'recent'}
                  pending={pending}
                  onActivate={() => {
                    if (!pending) onActivate(index);
                  }}
                  onSelect={() => {
                    if (!pending) onSelect(location);
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      {/* Buttons are siblings of the listbox so none is nested in an ARIA option. */}
      {recents.length > 0 && (
        <div className="pointer-events-none absolute top-0 right-0 flex flex-col items-end">
          <Button
            type="button"
            variant="ghost"
            className="pointer-events-auto h-11 px-2.5 text-xs text-content-muted"
            onClick={onClear}
          >
            Clear all
          </Button>
          {recents.map((location) => (
            <div key={location.id} className="grid h-12 place-items-center">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="pointer-events-auto size-11 text-content-muted"
                aria-label={`Remove ${location.displayName} from recent locations`}
                onClick={() => onRemove(location.id)}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
