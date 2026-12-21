'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useAnnounce } from '@/components/feedback/live-region';
import { Button } from '@/components/ui/button';
import { useHydrated } from '@/hooks/use-hydrated';
import { useMapLocate } from '@/hooks/use-map-locate';
import { useMapPoint } from '@/hooks/use-map-point';
import { usePinState } from '@/hooks/use-pin-state';
import { formatCoordinates } from '@/lib/format-location';
import { MAP_LAYOUT, ZOOM_LOCATE, ZOOM_PIN, ZOOM_SELECTED } from '@/lib/map/constants';
import { normalizePoint, spokenCoordinates, toPinParam, type MapPoint } from '@/lib/map/geo';
import { useLocationStore, useSelectedLocation } from '@/stores/location-store';

import { MapControls } from './map-controls';
import { MapSkeleton } from './map-skeleton';
import type { MapCommands, MapTarget, PanDirection } from './map-types';
import { PointDetailsPanel } from './point-details-panel';
import { PointWeatherSummary } from './point-weather-summary';
import { WeatherMap } from './weather-map';

export function WeatherMapPageContent() {
  const selected = useSelectedLocation();
  const hydrated = useHydrated(useLocationStore.persist);
  const { pin, setPin, clearPin } = usePinState();
  const { state: locateState, locate } = useMapLocate();
  const announce = useAnnounce();
  const [commands, setCommands] = useState<MapCommands | null>(null);
  const [panLimits, setPanLimits] = useState<PanDirection[]>([]);
  const [zoom, setZoom] = useState(7);
  const [target, setTarget] = useState<MapTarget | null>(null);
  const [locatePopup, setLocatePopup] = useState(false);
  const [showUserWeather, setShowUserWeather] = useState(false);
  const revision = useRef(0);
  const [popupRevision, setPopupRevision] = useState(0);
  const selectedPoint = useMemo(
    () => (selected ? normalizePoint({ lat: selected.latitude, lng: selected.longitude }) : null),
    [selected],
  );
  const userPoint = locateState.status === 'success' ? locateState.userPoint : null;
  const activePin = pin;
  const located = locatePopup && !activePin ? userPoint : null;
  const active = activePin ?? (located && showUserWeather ? located : selectedPoint);
  const known = active && !activePin && !(located && showUserWeather) ? selected : null;
  const details = useMapPoint(active, known);
  const announced = useRef('');
  const detailsKey = active ? toPinParam(active) : '';

  useEffect(() => {
    if (!hydrated) return;
    return useLocationStore.subscribe(
      ({ selectedLocation: next }, { selectedLocation: previous }) => {
        if (
          next === previous ||
          (next &&
            previous &&
            next.id === previous.id &&
            next.latitude === previous.latitude &&
            next.longitude === previous.longitude &&
            next.name === previous.name)
        )
          return;
        clearPin();
        setLocatePopup(false);
        setShowUserWeather(false);
        announced.current = '';
        if (next) {
          const point = normalizePoint({ lat: next.latitude, lng: next.longitude });
          setTarget({ point, zoom: ZOOM_SELECTED, revision: ++revision.current });
          announce(`Map centered on ${next.name}`);
        }
      },
    );
  }, [announce, clearPin, hydrated]);

  useEffect(() => {
    const onScreen = details.weather.data;
    if (
      !detailsKey ||
      !onScreen ||
      !details.location ||
      details.reverse.isFetching ||
      details.weather.isPlaceholderData
    )
      return;
    if (announced.current === detailsKey) return;
    announced.current = detailsKey;
    const temperature = onScreen.current.temperature;
    const condition = onScreen.current.condition.label.toLowerCase();
    announce(
      `Weather loaded for ${details.location.name}: ${temperature == null ? condition : `${temperature} degrees, ${condition}`}`,
    );
  }, [
    announce,
    detailsKey,
    details.location,
    details.reverse.isFetching,
    details.weather.data,
    details.weather.isPlaceholderData,
  ]);

  function clear() {
    clearPin();
    announced.current = selectedPoint ? toPinParam(selectedPoint) : '';
    announce('Pin cleared');
  }

  function drop(point: MapPoint, currentZoom = zoom) {
    if (!setPin(point)) return;
    setLocatePopup(false);
    setShowUserWeather(false);
    setPopupRevision(++revision.current);
    announced.current = '';
    if (currentZoom < 5) setTarget({ point, zoom: 6, revision: revision.current });
    announce(`Pin dropped at ${spokenCoordinates(point)}`);
  }

  async function find() {
    const outcome = await locate();
    if (outcome?.status === 'error') {
      toast.error(outcome.message);
    } else if (outcome?.status === 'success') {
      if (pin) clearPin();
      setShowUserWeather(false);
      setLocatePopup(true);
      setPopupRevision(++revision.current);
      setTarget({ point: outcome.userPoint, zoom: ZOOM_LOCATE, revision: revision.current });
      announce('Map centered on your location');
    }
  }

  function goToSelection() {
    if (!selectedPoint || !selected) return;
    clearPin();
    setLocatePopup(false);
    setShowUserWeather(false);
    setTarget({ point: selectedPoint, zoom: ZOOM_SELECTED, revision: ++revision.current });
    announce(`Map centered on ${selected.name}`);
  }

  function closePopup(owner: 'pin' | 'user') {
    if (owner === 'pin') clear();
    else {
      setLocatePopup(false);
      setShowUserWeather(false);
    }
  }

  const popup = activePin
    ? {
        owner: 'pin' as const,
        revision: popupRevision,
        content: <PointWeatherSummary details={details} variant="compact" onPromoted={clearPin} />,
      }
    : located
      ? {
          owner: 'user' as const,
          revision: popupRevision,
          content: showUserWeather ? (
            <PointWeatherSummary
              details={details}
              variant="compact"
              title="You are here"
              onPromoted={() => closePopup('user')}
            />
          ) : (
            <div className="grid gap-2 pr-7">
              <h3 className="text-sm font-semibold">You are here</h3>
              <p className="text-xs text-content-muted">
                {formatCoordinates(located.lat, located.lon)}
              </p>
              <Button
                type="button"
                className="min-h-10 justify-self-start"
                onClick={() => setShowUserWeather(true)}
              >
                Use this point
              </Button>
            </div>
          ),
        }
      : null;

  return (
    <div className={MAP_LAYOUT}>
      <div className="relative isolate z-0 min-w-0" data-weather-map-surface>
        {hydrated ? (
          <WeatherMap
            variant="full"
            selected={selected}
            pin={activePin}
            popup={popup}
            target={
              target ??
              (activePin && popupRevision === 0
                ? { point: activePin, zoom: ZOOM_PIN, revision: 0 }
                : null)
            }
            user={
              locateState.status === 'success'
                ? { point: locateState.userPoint, accuracyMeters: locateState.accuracyMeters }
                : null
            }
            onCommands={setCommands}
            onZoom={setZoom}
            onPanLimits={setPanLimits}
            onPin={drop}
            onPopupClose={closePopup}
          />
        ) : (
          <MapSkeleton />
        )}
        <MapControls
          commands={commands}
          panLimits={panLimits}
          zoom={zoom}
          locateStatus={locateState.status}
          hasSelection={Boolean(selected)}
          onLocate={() => void find()}
          onSelected={goToSelection}
          onDrop={drop}
        />
      </div>
      <PointDetailsPanel
        details={details}
        title={located && showUserWeather ? 'You are here' : undefined}
        onClear={activePin ? clear : undefined}
        onPromoted={activePin ? clearPin : undefined}
      />
    </div>
  );
}
