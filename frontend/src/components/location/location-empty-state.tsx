import { MapPinOff } from 'lucide-react';

import { Button } from '@/components/ui/button';

export function LocationEmptyState({
  query,
  onSearchAll,
}: {
  query: string;
  onSearchAll?: () => void;
}) {
  return (
    <div className="flex gap-3 px-3 py-4">
      <MapPinOff aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-content-muted" />
      <div className="min-w-0">
        <p className="text-sm font-semibold break-words">{`No locations found for "${query}"`}</p>
        <p className="mt-1 text-xs leading-5 text-content-muted">
          Try a city name, postal code, landmark or coordinates.
        </p>
        {onSearchAll && (
          <Button
            type="button"
            variant="outline"
            className="mt-2 min-h-11 max-w-full px-2.5 text-xs whitespace-normal"
            onClick={onSearchAll}
          >
            Search addresses and landmarks
          </Button>
        )}
      </div>
    </div>
  );
}
