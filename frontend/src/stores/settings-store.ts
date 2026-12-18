import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type TemperatureUnit = 'celsius' | 'fahrenheit';

type SettingsState = {
  temperatureUnit: TemperatureUnit;
  setTemperatureUnit: (unit: TemperatureUnit) => void;
  reset: () => void;
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      temperatureUnit: 'celsius',
      setTemperatureUnit: (temperatureUnit) => set({ temperatureUnit }),
      reset: () => set({ temperatureUnit: 'celsius' }),
    }),
    {
      name: 'weatherwise-settings',
      partialize: ({ temperatureUnit }) => ({ temperatureUnit }),
      skipHydration: true,
    },
  ),
);

export function useTemperatureUnit(): TemperatureUnit {
  return useSettingsStore((state) => state.temperatureUnit);
}
