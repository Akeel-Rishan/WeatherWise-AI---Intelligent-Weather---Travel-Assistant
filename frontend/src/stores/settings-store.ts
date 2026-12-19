import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';
import { getDefaultUnit, type TemperatureUnit } from '@/lib/default-unit';

export type { TemperatureUnit } from '@/lib/default-unit';

type SettingsState = {
  temperatureUnit: TemperatureUnit;
  requestedUnit: TemperatureUnit | null;
  setTemperatureUnit: (unit: TemperatureUnit) => void;
  requestUnit: (unit: TemperatureUnit | null) => void;
  reset: () => void;
};

type PersistedSettings = Pick<SettingsState, 'temperatureUnit'>;

function isTemperatureUnit(value: unknown): value is TemperatureUnit {
  return value === 'celsius' || value === 'fahrenheit';
}

const storage: PersistStorage<PersistedSettings> = {
  getItem(name) {
    try {
      const value = localStorage.getItem(name);
      const saved: unknown = value === null ? null : JSON.parse(value);
      if (typeof saved !== 'object' || !saved || !('state' in saved)) return null;
      const { state } = saved;
      if (
        typeof state !== 'object' ||
        !state ||
        !('temperatureUnit' in state) ||
        !isTemperatureUnit(state.temperatureUnit)
      )
        return null;
      return { state: { temperatureUnit: state.temperatureUnit } };
    } catch {
      return null;
    }
  },
  setItem(name, value) {
    try {
      localStorage.setItem(name, JSON.stringify(value));
    } catch {
      // The choice still works for this page when storage is unavailable.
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

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      temperatureUnit: 'celsius',
      requestedUnit: null,
      setTemperatureUnit: (temperatureUnit) => set({ temperatureUnit, requestedUnit: null }),
      requestUnit: (requestedUnit) =>
        set((state) => ({
          requestedUnit: requestedUnit === state.temperatureUnit ? null : requestedUnit,
        })),
      reset: () =>
        set({
          temperatureUnit: getDefaultUnit(globalThis.navigator?.language),
          requestedUnit: null,
        }),
    }),
    {
      name: 'weatherwise-settings',
      storage,
      partialize: ({ temperatureUnit }) => ({ temperatureUnit }),
      skipHydration: true,
      merge: (persisted, current) => {
        const unit = (persisted as { temperatureUnit?: unknown } | undefined)?.temperatureUnit;
        return {
          ...current,
          temperatureUnit: isTemperatureUnit(unit)
            ? unit
            : getDefaultUnit(globalThis.navigator?.language),
        };
      },
    },
  ),
);

export function useTemperatureUnit(): TemperatureUnit {
  return useSettingsStore((state) => state.temperatureUnit);
}
