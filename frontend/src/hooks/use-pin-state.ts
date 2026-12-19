'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';

import { CLICK_THROTTLE_MS } from '@/lib/map/constants';
import {
  isValidPoint,
  normalizePoint,
  parsePinParam,
  toPinParam,
  type MapPoint,
} from '@/lib/map/geo';

export function usePinState() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [pin, updatePin] = useState(() => parsePinParam(new URLSearchParams(search).get('pin')));
  const lastAccepted = useRef(-Infinity);
  const desiredPin = useRef(new URLSearchParams(search).get('pin'));
  const updateUrl = useCallback(
    (point: MapPoint | null) => {
      const params = new URLSearchParams(search);
      const value = point ? toPinParam(point) : null;
      if (value === desiredPin.current) return;
      desiredPin.current = value;
      if (value) params.set('pin', value);
      else params.delete('pin');
      const next = params.toString();
      const href = `${pathname}${next ? `?${next}` : ''}`;
      // Keep the current page alive when Next cannot fetch a route update offline.
      if (!navigator.onLine) window.history.replaceState(null, '', href);
      else router.replace(href, { scroll: false });
    },
    [pathname, router, search],
  );
  const setPin = useCallback(
    (point: MapPoint) => {
      const now = performance.now();
      if (!isValidPoint(point) || now - lastAccepted.current < CLICK_THROTTLE_MS) return false;
      lastAccepted.current = now;
      const normalized = normalizePoint({ lat: point.lat, lng: point.lon });
      updatePin(normalized);
      updateUrl(normalized);
      return true;
    },
    [updateUrl],
  );
  const clearPin = useCallback(() => {
    updatePin(null);
    updateUrl(null);
  }, [updateUrl]);
  return { pin, setPin, clearPin };
}
