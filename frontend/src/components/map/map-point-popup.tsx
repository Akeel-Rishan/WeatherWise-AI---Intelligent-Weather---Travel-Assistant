'use client';

import { InfoWindow, useMap, type AdvancedMarkerRef } from '@vis.gl/react-google-maps';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

function fitPopup(map: google.maps.Map, element: HTMLElement, reducedMotion: boolean) {
  const bounds = map.getDiv().getBoundingClientRect();
  const popup = (element.closest('.gm-style-iw-c') ?? element).getBoundingClientRect();
  if (!popup.width || !popup.height) return;
  // Keep the top-left control stack and bottom attribution visible.
  const x =
    Math.max(0, popup.right - bounds.right + 8) + Math.min(0, popup.left - bounds.left - 56);
  const y =
    Math.max(0, popup.bottom - bounds.bottom + 36) + Math.min(0, popup.top - bounds.top - 8);
  if (Math.abs(x) < 2 && Math.abs(y) < 2) return;
  if (!reducedMotion) {
    map.panBy(x, y);
    return;
  }
  const projection = map.getProjection();
  const center = map.getCenter();
  const zoom = map.getZoom();
  if (!projection || !center || zoom === undefined) return;
  const projected = projection.fromLatLngToPoint(center);
  if (!projected) return;
  const scale = 2 ** zoom;
  const next = projection.fromPointToLatLng(
    new google.maps.Point(projected.x + x / scale, projected.y + y / scale),
  );
  if (next) map.setCenter(next);
}

export function MapPointPopup({
  anchor,
  waitForCamera,
  onClose,
  children,
}: {
  anchor: AdvancedMarkerRef | null;
  waitForCamera?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const map = useMap();
  const reducedMotion = usePrefersReducedMotion();
  const content = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!anchor || !map) return;
    const waiting = waitForCamera && !reducedMotion;
    const idle = waiting ? map.addListener('idle', () => setOpen(true)) : undefined;
    const timer = window.setTimeout(() => setOpen(true), waiting ? 650 : 0);
    return () => {
      idle?.remove();
      window.clearTimeout(timer);
    };
  }, [anchor, map, reducedMotion, waitForCamera]);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (!map || !open || event.key !== 'Escape' || event.defaultPrevented) return;
      const surface = map.getDiv().closest('[data-weather-map-surface]');
      if (
        event.target !== document.body &&
        (!(event.target instanceof Element) || !surface?.contains(event.target))
      )
        return;
      event.preventDefault();
      if (content.current?.contains(document.activeElement)) focusMap(map);
      onClose();
    }
    document.addEventListener('keydown', escape, true);
    return () => document.removeEventListener('keydown', escape, true);
  }, [map, onClose, open]);

  useEffect(() => {
    if (!map || !open || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    let observed: HTMLElement | null = null;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (observed) fitPopup(map, observed, reducedMotion);
      });
    });
    // A portal mounts asynchronously inside the InfoWindow and may resize when weather arrives.
    function attach() {
      if (!content.current || content.current === observed || !content.current.isConnected) return;
      observer.disconnect();
      observed = content.current;
      observer.observe(observed);
    }
    const dom = new MutationObserver(attach);
    dom.observe(map.getDiv(), { childList: true, subtree: true });
    attach();
    return () => {
      observer.disconnect();
      dom.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [map, open, reducedMotion]);

  if (!anchor || !open) return null;
  return (
    <InfoWindow
      anchor={anchor}
      className="wx-point-popup"
      ariaLabel="Point weather"
      minWidth={220}
      maxWidth={280}
      headerDisabled
      disableAutoPan={reducedMotion}
      shouldFocus={false}
      onCloseClick={onClose}
    >
      <div ref={content} className="wx-point-popup-content">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close popup"
          onClick={() => {
            if (map) focusMap(map);
            onClose();
          }}
          className="absolute top-1 right-1 size-10 rounded-xl"
        >
          <X aria-hidden />
        </Button>
        {children}
      </div>
    </InfoWindow>
  );
}

function focusMap(map: google.maps.Map) {
  map.getDiv().querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
}
