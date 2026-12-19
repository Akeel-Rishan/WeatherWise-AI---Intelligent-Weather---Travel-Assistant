// Start over Sri Lanka when there is no selected location or shared pin.
export const DEFAULT_MAP_VIEW = { center: [7.8731, 80.7718] as [number, number], zoom: 7 };
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 18;
export const ZOOM_SELECTED = 10;
export const ZOOM_PIN = 10;
export const ZOOM_LOCATE = 12;
export const ZOOM_PREVIEW = 9;
export const MAX_BOUNDS: [[number, number], [number, number]] = [
  [-85, -180],
  [85, 180],
];
export const CLICK_THROTTLE_MS = 400;
export const TILE_ERROR_WINDOW_MS = 5_000;
export const TILE_ERROR_THRESHOLD = 3;
export const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL?.trim() || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>';

export const MAP_HEIGHT = {
  full: 'h-[max(360px,60dvh)] lg:h-[clamp(480px,calc(100dvh-220px),760px)]',
  preview: 'h-[240px] lg:h-[280px]',
};
export const MAP_LAYOUT = 'grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]';
