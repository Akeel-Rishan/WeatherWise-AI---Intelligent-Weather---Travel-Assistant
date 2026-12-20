import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LocationSearch } from '@/components/location/location-search';
import { destinationCell, MAX_DESTINATIONS, toComparisonPlace } from '@/lib/compare/presets';
import { getCountryFlagEmoji, secondaryLabel } from '@/lib/format-location';
import type { ComparePlace } from '@/types/compare';

export function DestinationChips({
  destinations,
  onAdd,
  onRemove,
  onMove,
  message,
}: {
  destinations: ComparePlace[];
  onAdd: (place: ComparePlace) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  message?: string | null;
}) {
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-2 text-sm font-semibold">Destinations</legend>
      <ol aria-label="Destination order" className="flex flex-wrap gap-2">
        {destinations.map((place, index) => (
          <li
            key={destinationCell(place)}
            className="flex max-w-full flex-wrap items-center gap-0.5 rounded-xl border bg-background px-2 py-1"
          >
            <span className="compare-index" data-compare-index={index}>
              {index + 1}
            </span>
            <div className="min-w-0 flex-1 px-1">
              <div className="wrap-anywhere text-sm font-medium">
                {getCountryFlagEmoji(place.countryCode)} {place.name}
              </div>
              <div className="wrap-anywhere text-xs text-content-muted">
                {secondaryLabel({ admin1: place.admin1 ?? null, country: place.country ?? null })}
              </div>
            </div>
            <div className="flex items-center">
              <Button
                type="button"
                variant="ghost"
                className="size-11 p-0"
                aria-label={'Move ' + place.name + ' earlier'}
                disabled={index === 0}
                onClick={() => onMove(index, -1)}
              >
                <ArrowLeft aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="size-11 p-0"
                aria-label={'Move ' + place.name + ' later'}
                disabled={index === destinations.length - 1}
                onClick={() => onMove(index, 1)}
              >
                <ArrowRight aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="size-11 p-0"
                aria-label={'Remove ' + place.name}
                onClick={() => onRemove(index)}
              >
                <X aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      {destinations.length < MAX_DESTINATIONS ? (
        <div className="max-w-lg">
          <label htmlFor="compare-location" className="mb-1 block text-sm font-medium">
            Add a destination
          </label>
          <LocationSearch
            inputId="compare-location"
            variant="inline"
            commitToGlobal={false}
            showGeolocate
            onSelect={(location) => onAdd(toComparisonPlace(location))}
          />
        </div>
      ) : (
        <p className="text-sm text-content-muted">You can compare up to five destinations.</p>
      )}
      {message && (
        <p role="status" className="text-sm text-content-muted">
          {message}
        </p>
      )}
    </fieldset>
  );
}
