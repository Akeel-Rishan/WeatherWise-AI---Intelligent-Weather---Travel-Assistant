'use client';

import { AdvancedMarker } from '@vis.gl/react-google-maps';

import { mapCenter } from '@/lib/map/camera';
import type { MapPoint } from '@/lib/map/geo';

import { MarkerPin } from './marker-icons';

export function SelectedMarker({
  point,
  name,
  keyboard,
}: {
  point: MapPoint;
  name: string;
  keyboard: boolean;
}) {
  return (
    <AdvancedMarker
      title={`Selected location: ${name}`}
      position={mapCenter(point)}
      anchorTop="-38px"
      clickable={keyboard}
      zIndex={1}
    >
      <MarkerPin variant="selected" />
    </AdvancedMarker>
  );
}
