'use client';

import { useEffect, useRef, useState } from 'react';

import { reverseGeocode } from '@/lib/api/locations';
import { formatCoordinates, roundCoordinate } from '@/lib/format-location';
import {
  checkGeolocationSupport,
  GeolocationError,
  getCurrentPosition,
  type GeolocationErrorCode,
} from '@/lib/geolocation';
import { useLocationStore } from '@/stores/location-store';
import type { Location } from '@/types/location';

const unsupported = "Your browser doesn't support location access here.";
const messages: Record<GeolocationErrorCode, string> = {
  unsupported,
  'insecure-context': unsupported,
  denied:
    'Location permission was blocked. You can search for a place instead, or allow location access in your browser’s site settings.',
  timeout: "Couldn't get your location in time. Please try again.",
  unavailable: "Your device couldn't determine its location.",
};

type State =
  | { status: 'idle' | 'requesting' | 'resolving' }
  | { status: 'success'; location: Location }
  | { status: 'error'; message: string };
type Outcome = Extract<State, { status: 'success' | 'error' }>;

async function permissionDenied() {
  try {
    return (await navigator.permissions?.query({ name: 'geolocation' }))?.state === 'denied';
  } catch {
    return false;
  }
}

function fallbackLocation(latitude: number, longitude: number): Location {
  return {
    id: `coord:${latitude.toFixed(4)},${longitude.toFixed(4)}`,
    name: 'My location',
    displayName: formatCoordinates(latitude, longitude),
    latitude,
    longitude,
    admin1: null,
    admin2: null,
    country: null,
    countryCode: null,
    timezone: null,
    elevation: null,
    population: null,
    source: 'coordinates',
  };
}

export function useGeolocate(commitToGlobal = true) {
  const [state, setState] = useState<State>({ status: 'idle' });
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function locate(): Promise<Outcome | null> {
    if (request.current) return null;
    const controller = new AbortController();
    const selectionAtStart = useLocationStore.getState().selectedLocation;
    request.current = controller;
    setState({ status: 'requesting' });
    try {
      checkGeolocationSupport();
      if (await permissionDenied()) throw new GeolocationError('denied');
      if (controller.signal.aborted) return null;
      const position = await getCurrentPosition();
      if (controller.signal.aborted) return null;

      const lat = roundCoordinate(position.latitude);
      const lon = roundCoordinate(position.longitude);
      setState({ status: 'resolving' });
      let location: Location;
      try {
        ({ location } = await reverseGeocode(lat, lon, { signal: controller.signal }));
      } catch {
        location = fallbackLocation(lat, lon);
      }
      if (controller.signal.aborted) return null;
      const store = useLocationStore.getState();
      if (commitToGlobal && store.selectedLocation !== selectionAtStart) {
        setState({ status: 'idle' });
        return null;
      }
      if (commitToGlobal) store.selectLocation(location);
      else store.addRecent(location);
      const result = { status: 'success', location } as const;
      setState(result);
      return result;
    } catch (error) {
      if (controller.signal.aborted) return null;
      const message = messages[error instanceof GeolocationError ? error.code : 'unavailable'];
      const result = { status: 'error', message } as const;
      setState(result);
      return result;
    } finally {
      request.current = null;
    }
  }

  return { state, locate, isBusy: state.status === 'requesting' || state.status === 'resolving' };
}
