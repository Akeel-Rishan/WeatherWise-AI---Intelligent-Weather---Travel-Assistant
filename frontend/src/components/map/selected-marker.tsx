'use client';

import { Marker } from 'react-leaflet';

import type { MapPoint } from '@/lib/map/geo';

import { selectedIcon } from './marker-icons';

export function SelectedMarker({
  point,
  name,
  keyboard = true,
}: {
  point: MapPoint;
  name: string;
  keyboard?: boolean;
}) {
  const label = `Selected location: ${name}`;
  return (
    <Marker
      position={[point.lat, point.lon]}
      icon={selectedIcon}
      alt={label}
      title={label}
      keyboard={keyboard}
      interactive={keyboard}
      eventHandlers={{
        add: ({ target }) => target.getElement()?.setAttribute('aria-label', label),
      }}
    />
  );
}
