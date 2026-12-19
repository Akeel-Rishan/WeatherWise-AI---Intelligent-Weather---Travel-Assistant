'use client';

import type { Marker } from 'leaflet';
import { X } from 'lucide-react';
import { useEffect, type ReactNode, type RefObject } from 'react';
import { Popup, useMap } from 'react-leaflet';

import { Button } from '@/components/ui/button';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

export function MapPointPopup({
  marker,
  revision,
  waitForFlight = false,
  onClose,
  children,
}: {
  marker: RefObject<Marker | null>;
  revision: number;
  waitForFlight?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const map = useMap();
  const reducedMotion = usePrefersReducedMotion();
  useEffect(() => {
    let observer: ResizeObserver | undefined;
    let frame = 0;
    function fit(element: HTMLElement) {
      const bounds = map.getContainer().getBoundingClientRect();
      const popup = element.getBoundingClientRect();
      const horizontal =
        Math.max(0, popup.right - bounds.right + 10) + Math.min(0, popup.left - bounds.left - 48);
      const vertical =
        Math.max(0, popup.bottom - bounds.bottom + 32) + Math.min(0, popup.top - bounds.top - 12);
      if (Math.abs(horizontal) > 1 || Math.abs(vertical) > 1)
        map.panBy([horizontal, vertical], { animate: false });
    }
    function open() {
      map.off('moveend', open);
      clearTimeout(timer);
      marker.current?.openPopup();
      // Leaflet auto-pans with animation. Keep its edge padding when motion is reduced.
      const element = marker.current?.getPopup()?.getElement();
      if (!reducedMotion || !element) return;
      frame = requestAnimationFrame(() => fit(element));
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() => fit(element));
        });
        observer.observe(element);
      }
    }
    const flying = waitForFlight && !reducedMotion;
    if (flying) map.once('moveend', open);
    const timer = setTimeout(open, flying ? 900 : 0);
    return () => {
      map.off('moveend', open);
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [map, marker, reducedMotion, revision, waitForFlight]);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || !marker.current?.isPopupOpen())
        return;
      const target = event.target;
      const container = map.getContainer();
      const surface = container.closest('[data-weather-map-surface]') ?? container;
      if (target instanceof Element && target !== document.body && !surface.contains(target))
        return;
      event.preventDefault();
      onClose();
      if (!(target instanceof Element && target.closest('nav')))
        container.focus({ preventScroll: true });
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [map, marker, onClose]);

  return (
    <Popup
      className="wx-point-popup"
      closeButton={false}
      closeOnEscapeKey={false}
      closeOnClick={false}
      autoPan={!reducedMotion}
      autoPanPaddingTopLeft={[50, 12]}
      autoPanPaddingBottomRight={[10, 32]}
      minWidth={220}
      maxWidth={280}
      maxHeight={Math.max(160, map.getSize().y - 118)}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Close popup"
        onClick={() => {
          onClose();
          map.getContainer().focus({ preventScroll: true });
        }}
        className="absolute top-1 right-1 size-10 rounded-xl"
      >
        <X aria-hidden />
      </Button>
      {children}
    </Popup>
  );
}
