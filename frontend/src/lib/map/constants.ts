// Start over Sri Lanka when there is no selected location or shared pin.
export const DEFAULT_MAP_VIEW = { center: { lat: 7.8731, lng: 80.7718 }, zoom: 7 };
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 18;
export const ZOOM_SELECTED = 10;
export const ZOOM_PIN = 10;
export const ZOOM_LOCATE = 12;
export const ZOOM_PREVIEW = 9;
export const MAP_RESTRICTION = {
  latLngBounds: { north: 85, south: -85, west: -180, east: 180 },
  strictBounds: true,
};
export const CLICK_THROTTLE_MS = 400;
export const MAP_LOAD_TIMEOUT_MS = 15_000;
export const MAP_TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL?.trim() || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const GOOGLE_MAPS = {
  apiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim(),
  mapId:
    process.env.NEXT_PUBLIC_GOOGLE_MAP_ID?.trim() ||
    (process.env.NODE_ENV === 'development' ? 'DEMO_MAP_ID' : undefined),
};

export const MAP_HEIGHT = {
  full: 'h-[max(360px,60dvh)] lg:h-[clamp(480px,calc(100dvh-220px),760px)]',
  preview: 'h-[240px] lg:h-[280px]',
};
export const MAP_LAYOUT = 'grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]';
