import type { TemperatureUnit } from '@/stores/settings-store';

export const queryKeys = {
  backendHealth: ['backend-health'],
  locations: {
    search: (query: string) => ['locations', 'search', query] as const,
    submitted: (query: string) => ['locations', 'submitted', query] as const,
  },
} as const;
export const weatherKeys = {
  overview: (
    lat2: number | null,
    lon2: number | null,
    unit: TemperatureUnit,
    days: number,
    hours: number,
  ) => ['weather', 'overview', lat2, lon2, unit, days, hours] as const,
  hourly: (lat2: number | null, lon2: number | null, unit: TemperatureUnit, date: string | null) =>
    ['weather', 'hourly', lat2, lon2, unit, date] as const,
} as const;
