'use client';

import { divIcon } from 'leaflet';

const pinPath = 'M16 1C8.3 1 2 7.3 2 15c0 10 14 23 14 23s14-13 14-23C30 7.3 23.7 1 16 1Z';
const pinMarkup = `<svg viewBox="0 0 32 40" width="32" height="40" aria-hidden="true"><path d="${pinPath}"/><circle cx="16" cy="15" r="4"/></svg>`;
const pinSize = {
  iconSize: [32, 40] as [number, number],
  iconAnchor: [16, 38] as [number, number],
  popupAnchor: [0, -34] as [number, number],
};

export const selectedIcon = divIcon({
  ...pinSize,
  html: pinMarkup,
  className: 'wx-marker wx-marker-selected',
});
export const pinIcon = divIcon({
  ...pinSize,
  html: pinMarkup,
  className: 'wx-marker wx-marker-pin',
});
export const userIcon = divIcon({
  iconSize: [20, 20],
  iconAnchor: [10, 10],
  popupAnchor: [0, -8],
  className: 'wx-marker wx-marker-user',
  html: '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="8"/></svg>',
});
