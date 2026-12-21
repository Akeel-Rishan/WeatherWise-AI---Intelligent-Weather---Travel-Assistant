import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';
import { getDefaultUnit, type TemperatureUnit } from '@/lib/default-unit';
import type { WeatherEffectsPreference } from '@/lib/weather-fx';

export type { TemperatureUnit } from '@/lib/default-unit';

type SettingsState = {
  temperatureUnit: TemperatureUnit;
  requestedUnit: TemperatureUnit | null;
  singleKeyShortcuts: boolean;
  weatherEffects: WeatherEffectsPreference;
  setTemperatureUnit: (unit: TemperatureUnit) => void;
  requestUnit: (unit: TemperatureUnit | null) => void;
  setSingleKeyShortcuts: (enabled: boolean) => void;
  setWeatherEffects: (preference: WeatherEffectsPreference) => void;
  reset: () => void;
};

type PersistedSettings = Pick<SettingsState, 'temperatureUnit'> &
  Partial<Pick<SettingsState, 'singleKeyShortcuts' | 'weatherEffects'>>;

const defaults = { singleKeyShortcuts: true, weatherEffects: 'auto' } as const;

export function isWeatherEffectsPreference(value: unknown): value is WeatherEffectsPreference {
  return value === 'auto' || value === 'on' || value === 'off';
}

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
      const preferences: PersistedSettings = { temperatureUnit: state.temperatureUnit };
      if ('singleKeyShortcuts' in state && typeof state.singleKeyShortcuts === 'boolean')
        preferences.singleKeyShortcuts = state.singleKeyShortcuts;
      if ('weatherEffects' in state && isWeatherEffectsPreference(state.weatherEffects))
        preferences.weatherEffects = state.weatherEffects;
      return {
        state: preferences,
        version: 'version' in saved && typeof saved.version === 'number' ? saved.version : 0,
      };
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
      ...defaults,
      setTemperatureUnit: (temperatureUnit) => set({ temperatureUnit, requestedUnit: null }),
      requestUnit: (requestedUnit) =>
        set((state) => ({
          requestedUnit: requestedUnit === state.temperatureUnit ? null : requestedUnit,
        })),
      setSingleKeyShortcuts: (singleKeyShortcuts) => set({ singleKeyShortcuts }),
      setWeatherEffects: (weatherEffects) => set({ weatherEffects }),
      reset: () =>
        set({
          temperatureUnit: getDefaultUnit(globalThis.navigator?.language),
          requestedUnit: null,
          ...defaults,
        }),
    }),
    {
      name: 'weatherwise-settings',
      storage,
      version: 1,
      migrate: (persisted) => ({ ...(persisted as PersistedSettings), ...defaults }),
      partialize: ({ temperatureUnit, singleKeyShortcuts, weatherEffects }) => ({
        temperatureUnit,
        singleKeyShortcuts,
        weatherEffects,
      }),
      skipHydration: true,
      merge: (persisted, current) => {
        const settings = persisted as PersistedSettings | undefined;
        const unit = settings?.temperatureUnit;
        return {
          ...current,
          singleKeyShortcuts: settings?.singleKeyShortcuts ?? defaults.singleKeyShortcuts,
          weatherEffects: settings?.weatherEffects ?? defaults.weatherEffects,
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
