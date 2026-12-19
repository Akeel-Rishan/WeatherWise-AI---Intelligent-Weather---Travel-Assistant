import type { ReactNode } from 'react';

import type { MapPoint } from '@/lib/map/geo';
import type { Location } from '@/types/location';

export type MapTarget = { point: MapPoint; zoom: number; revision: number };
export type MapCommands = {
  zoomIn: () => void;
  zoomOut: () => void;
  center: () => MapPoint;
};
export type WeatherMapProps = {
  variant: 'full' | 'preview';
  selected: Location | null;
  pin?: MapPoint | null;
  target?: MapTarget | null;
  user?: { point: MapPoint; accuracyMeters: number } | null;
  popup?: { revision: number; owner: 'pin' | 'user'; content: ReactNode } | null;
  onPin?: (point: MapPoint, zoom?: number) => void;
  onPopupClose?: (owner: 'pin' | 'user') => void;
  onCommands?: (commands: MapCommands | null) => void;
  onZoom?: (zoom: number) => void;
};
