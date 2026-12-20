'use client';

import { useEffect } from 'react';

export function useMapResize(map: google.maps.Map | null) {
  useEffect(() => {
    if (!map || typeof ResizeObserver === 'undefined') return;
    const container = map.getDiv();
    let frame = 0;
    let width = container.clientWidth;
    let height = container.clientHeight;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (width === container.clientWidth && height === container.clientHeight) return;
        width = container.clientWidth;
        height = container.clientHeight;
        const center = map.getCenter();
        google.maps.event.trigger(map, 'resize');
        if (center && !map.getCenter()?.equals(center)) map.setCenter(center);
      });
    });
    observer.observe(container);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [map]);
}
