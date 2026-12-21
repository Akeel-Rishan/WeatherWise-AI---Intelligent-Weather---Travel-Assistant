'use client';

import { useSyncExternalStore } from 'react';
import { reducedMotionQuery as query } from '@/lib/motion';

function subscribe(callback: () => void) {
  const preference = window.matchMedia?.(query);
  preference?.addEventListener?.('change', callback);
  return () => preference?.removeEventListener?.('change', callback);
}

export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  );
}
