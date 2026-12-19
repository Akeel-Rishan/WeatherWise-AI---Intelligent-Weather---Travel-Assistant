'use client';

import { useEffect, useRef, useState } from 'react';

import {
  checkGeolocationSupport,
  GeolocationError,
  geolocationMessage,
  getCurrentPosition,
  permissionDenied,
} from '@/lib/geolocation';
import { isValidPoint, normalizePoint, type MapPoint } from '@/lib/map/geo';

type State =
  | { status: 'idle' | 'requesting' }
  | { status: 'success'; userPoint: MapPoint; accuracyMeters: number }
  | { status: 'error'; message: string };

export function useMapLocate() {
  const [state, setState] = useState<State>({ status: 'idle' });
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function locate() {
    if (pending.current) return null;
    const controller = new AbortController();
    pending.current = controller;
    setState({ status: 'requesting' });
    try {
      checkGeolocationSupport();
      if (await permissionDenied()) throw new GeolocationError('denied');
      if (controller.signal.aborted) return null;
      const { latitude, longitude, accuracy } = await getCurrentPosition({ includeAccuracy: true });
      if (controller.signal.aborted) return null;
      if (!isValidPoint({ lat: latitude, lon: longitude }))
        throw new GeolocationError('unavailable');
      const result = {
        status: 'success',
        userPoint: normalizePoint({ lat: latitude, lng: longitude }),
        accuracyMeters: Number.isFinite(accuracy) ? Math.min(5000, Math.max(0, accuracy)) : 0,
      } as const;
      setState(result);
      return result;
    } catch (error) {
      if (controller.signal.aborted) return null;
      const result = { status: 'error', message: geolocationMessage(error) } as const;
      setState(result);
      return result;
    } finally {
      pending.current = null;
    }
  }
  return { state, locate };
}
