'use client';

import { CloudSun, LayoutDashboard, MapPin, Search } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

import { ComingSoon } from '@/components/layout/coming-soon';
import { PageHeader } from '@/components/layout/page-header';
import { SystemStatus } from '@/components/layout/system-status';
import { GeolocateButton } from '@/components/location/geolocate-button';
import { LocationAttribution } from '@/components/location/location-attribution';
import { LocationSearch } from '@/components/location/location-search';
import { SelectedLocationBadge } from '@/components/location/selected-location-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { popularLocations } from '@/config/popular-locations';
import { useHydrated } from '@/hooks/use-hydrated';
import { focusLocationSearch } from '@/lib/focus-location-search';
import { formatCoordinates, locationToastName } from '@/lib/format-location';
import { useLocationStore, useSelectedLocation } from '@/stores/location-store';
import type { Location } from '@/types/location';

function EmptyLocation({ onSelect }: { onSelect: () => void }) {
  const selectLocation = useLocationStore((state) => state.selectLocation);
  function selectPreset(location: Location) {
    selectLocation(location);
    toast.success(`Location set to ${locationToastName(location)}`);
    onSelect();
  }

  return (
    <Card className="items-center gap-0 rounded-2xl px-4 py-8 text-center shadow-xs sm:px-8 sm:py-12">
      <span className="grid size-11 place-items-center rounded-xl border bg-accent text-accent-foreground">
        <MapPin aria-hidden="true" className="size-5" />
      </span>
      <h2 className="mt-4 text-xl font-semibold sm:text-2xl">
        Where do you want the forecast for?
      </h2>
      <p className="mt-2 text-sm leading-6 text-content-muted">
        No location permission needed. Just search for a place.
      </p>
      <div className="mt-5 w-full max-w-md text-left">
        <LocationSearch variant="inline" showGeolocate onSelect={onSelect} />
      </div>
      <GeolocateButton className="mt-3" onSelect={onSelect} />
      <div className="mt-6 w-full max-w-xl">
        <h3 className="mb-2 text-xs font-semibold text-content-muted">Popular destinations</h3>
        <div className="flex flex-wrap justify-center gap-2">
          {popularLocations.map((location) => (
            <Button
              key={location.id}
              type="button"
              variant="secondary"
              className="min-h-11 rounded-full px-4"
              onClick={() => selectPreset(location)}
            >
              {location.name}
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}

const sources = {
  'open-meteo': 'Open-Meteo',
  nominatim: 'OpenStreetMap',
  coordinates: 'Coordinates',
};

export function DashboardContent() {
  const hydrated = useHydrated(useLocationStore.persist);
  const selected = useSelectedLocation();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusSelection = useRef(false);

  useEffect(() => {
    if (hydrated && selected && focusSelection.current) {
      focusSelection.current = false;
      heading.current?.focus();
    }
  }, [hydrated, selected]);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          hydrated && selected
            ? selected.name
            : 'Your starting point for weather and travel planning.'
        }
        icon={LayoutDashboard}
      />
      <div className="grid min-w-0 gap-4 sm:gap-6">
        <SystemStatus />
        {!hydrated ? (
          <Card
            aria-busy="true"
            aria-label="Loading selected location"
            className="gap-4 rounded-2xl p-6"
          >
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-11 max-w-md" />
            <Skeleton className="h-5 w-24" />
          </Card>
        ) : selected ? (
          <>
            <Card
              aria-labelledby="selected-location-heading"
              className="min-w-0 gap-4 rounded-2xl p-4 shadow-xs sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  ref={heading}
                  tabIndex={-1}
                  id="selected-location-heading"
                  className="text-lg font-semibold"
                >
                  Selected location
                </h2>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-xl"
                  onClick={focusLocationSearch}
                >
                  <Search aria-hidden="true" /> Change location
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SelectedLocationBadge location={selected} />
                <Badge variant="secondary" className="border">
                  {selected.id.startsWith('preset:') ? 'Preset' : sources[selected.source]}
                </Badge>
              </div>
              <p className="text-sm break-words text-content-muted">{selected.displayName}</p>
              <dl className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-content-muted">Coordinates</dt>
                  <dd className="mt-1 tabular-nums">
                    {formatCoordinates(selected.latitude, selected.longitude)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-content-muted">Timezone</dt>
                  <dd className="mt-1 break-words">{selected.timezone ?? 'Unavailable'}</dd>
                </div>
                {selected.elevation !== null && (
                  <div>
                    <dt className="text-xs text-content-muted">Elevation</dt>
                    <dd className="mt-1 tabular-nums">
                      {selected.elevation.toLocaleString('en')} m
                    </dd>
                  </div>
                )}
              </dl>
              {selected.source === 'nominatim' && (
                <div>
                  <LocationAttribution />
                </div>
              )}
              <GeolocateButton className="justify-self-start self-start sm:hidden" />
            </Card>
            <ComingSoon
              title="Current weather and forecast"
              description="The forecast for your selected location will appear here in the next step."
              icon={CloudSun}
            />
          </>
        ) : (
          <EmptyLocation
            onSelect={() => {
              focusSelection.current = true;
            }}
          />
        )}
      </div>
    </>
  );
}
