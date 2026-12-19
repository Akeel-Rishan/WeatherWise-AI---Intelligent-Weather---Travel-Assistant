'use client';

import { useEffect, useRef, useState } from 'react';

export function useDelayedLoading(isLoading: boolean, { delayMs = 150, minVisibleMs = 400 } = {}) {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    if (visible === isLoading) return;
    const delay = isLoading ? delayMs : Math.max(0, minVisibleMs - (Date.now() - shownAt.current));
    const timer = setTimeout(() => {
      if (isLoading) shownAt.current = Date.now();
      setVisible(isLoading);
    }, delay);
    return () => clearTimeout(timer);
  }, [delayMs, isLoading, minVisibleMs, visible]);

  return visible;
}
