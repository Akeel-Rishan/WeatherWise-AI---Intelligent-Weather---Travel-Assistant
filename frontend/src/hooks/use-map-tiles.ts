'use client';

import { useRef, useState } from 'react';

import { TILE_ERROR_THRESHOLD, TILE_ERROR_WINDOW_MS } from '@/lib/map/constants';

export function useMapTiles() {
  const recent = useRef<number[]>([]);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  return {
    failed,
    revision,
    tileError: () => {
      const now = performance.now();
      recent.current = [
        ...recent.current.filter((time) => now - time <= TILE_ERROR_WINDOW_MS),
        now,
      ].slice(-TILE_ERROR_THRESHOLD);
      if (recent.current.length >= TILE_ERROR_THRESHOLD) setFailed(true);
    },
    tileLoaded: () => {
      if (recent.current.length >= TILE_ERROR_THRESHOLD) {
        recent.current = [];
        setFailed(false);
      }
    },
    retry: () => {
      recent.current = [];
      setFailed(false);
      setRevision((key) => key + 1);
    },
  };
}
