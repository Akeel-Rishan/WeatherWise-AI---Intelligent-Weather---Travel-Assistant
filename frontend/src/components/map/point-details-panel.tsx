import { MapPin } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { MapPointDetails } from '@/hooks/use-map-point';

import { PointWeatherSummary } from './point-weather-summary';

export function PointDetailsPanel({
  details,
  onClear,
  onPromoted,
  title,
}: {
  details?: MapPointDetails;
  onClear?: () => void;
  onPromoted?: () => void;
  title?: string;
}) {
  return (
    <Card
      role="region"
      aria-labelledby="map-details-heading"
      className="min-w-0 gap-3 rounded-2xl p-4"
    >
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-1">
        <h2 id="map-details-heading" className="text-base font-semibold tracking-tight">
          Point details
        </h2>
        {onClear && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-10 text-content-muted"
            onClick={onClear}
          >
            Clear pin
          </Button>
        )}
      </div>
      {details?.location ? (
        <PointWeatherSummary
          details={details}
          variant="full"
          onPromoted={onPromoted}
          title={title}
        />
      ) : (
        <div className="grid gap-2 rounded-xl border bg-muted/40 p-3.5 text-sm">
          <MapPin className="size-5 text-brand-text" aria-hidden />
          <p className="font-medium">Click anywhere on the map to see its weather.</p>
          <p className="text-xs text-content-muted">
            Use the arrow keys to pan, then choose “Drop pin at map center”.
          </p>
        </div>
      )}
    </Card>
  );
}
