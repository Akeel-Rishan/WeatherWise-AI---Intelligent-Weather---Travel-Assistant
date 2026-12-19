import { z } from 'zod';
import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';

import { roundCoordinate } from '@/lib/format-location';
import { locationSchema, type Location } from '@/types/location';

const maxRecents = 8;
export const locationStorageKey = 'weatherwise-location';
const persistedLocations = z.object({
  selectedLocation: locationSchema.nullable(),
  recentLocations: z.array(locationSchema),
});
type PersistedLocations = z.infer<typeof persistedLocations>;
type LocationState = PersistedLocations & {
  addRecent: (location: Location) => void;
  selectLocation: (location: Location) => void;
  clearSelectedLocation: () => void;
  removeRecent: (id: string) => void;
  clearRecents: () => void;
};

function roundedLocation(location: Location): Location {
  const parsed = locationSchema.parse(location);
  return {
    ...parsed,
    latitude: roundCoordinate(parsed.latitude),
    longitude: roundCoordinate(parsed.longitude),
  };
}

function placeKey(location: Location): string {
  return JSON.stringify([
    location.name.trim().toLowerCase(),
    location.admin1?.trim().toLowerCase() || '',
    location.country?.trim().toLowerCase() || '',
    location.latitude,
    location.longitude,
  ]);
}

function uniqueRecents(locations: Location[]): Location[] {
  const result: Location[] = [];
  const ids = new Set<string>();
  const places = new Set<string>();
  for (const location of locations) {
    const rounded = roundedLocation(location);
    const key = placeKey(rounded);
    if (ids.has(rounded.id) || places.has(key)) continue;
    result.push(rounded);
    ids.add(rounded.id);
    places.add(key);
    if (result.length === maxRecents) break;
  }
  return result;
}

const savedState = z.object({ state: persistedLocations, version: z.number().optional() });
const storage: PersistStorage<PersistedLocations> = {
  getItem(name) {
    try {
      const value = localStorage.getItem(name);
      return value === null ? null : (savedState.safeParse(JSON.parse(value)).data ?? null);
    } catch {
      return null;
    }
  },
  setItem(name, value) {
    try {
      localStorage.setItem(name, JSON.stringify(value));
    } catch {
      // In-memory selection still works when persistence is unavailable.
    }
  },
  removeItem(name) {
    try {
      localStorage.removeItem(name);
    } catch {
      // Storage can be blocked by the browser.
    }
  },
};

export const useLocationStore = create<LocationState>()(
  persist(
    (set) => ({
      selectedLocation: null,
      recentLocations: [],
      addRecent: (location) =>
        set((state) => ({ recentLocations: uniqueRecents([location, ...state.recentLocations]) })),
      selectLocation: (location) => {
        const selectedLocation = roundedLocation(location);
        set((state) => ({
          selectedLocation,
          recentLocations: uniqueRecents([selectedLocation, ...state.recentLocations]),
        }));
      },
      clearSelectedLocation: () => set({ selectedLocation: null }),
      removeRecent: (id) =>
        set((state) => ({
          recentLocations: state.recentLocations.filter((item) => item.id !== id),
        })),
      clearRecents: () => set({ recentLocations: [] }),
    }),
    {
      name: locationStorageKey,
      storage,
      skipHydration: true,
      partialize: ({ selectedLocation, recentLocations }) => ({
        selectedLocation,
        recentLocations,
      }),
      merge: (persisted, state) => {
        const parsed = persistedLocations.safeParse(persisted);
        if (!parsed.success) return state;
        return {
          ...state,
          selectedLocation:
            parsed.data.selectedLocation && roundedLocation(parsed.data.selectedLocation),
          recentLocations: uniqueRecents(parsed.data.recentLocations),
        };
      },
    },
  ),
);

export function useSelectedLocation() {
  return useLocationStore((state) => state.selectedLocation);
}

export function useRecentLocations() {
  return useLocationStore((state) => state.recentLocations);
}
