'use client';

import { useSyncExternalStore } from 'react';

type Hydration = {
  onFinishHydration: (listener: () => void) => () => void;
  hasHydrated: () => boolean;
};

export function useHydrated(store: Hydration): boolean {
  return useSyncExternalStore(store.onFinishHydration, store.hasHydrated, () => false);
}
