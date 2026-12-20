import type { TemperatureUnit } from '@/stores/settings-store';
import type { ListParams } from '@/lib/history/list-params';
import type { SummaryPeriod } from '@/types/summary';

export const queryKeys = {
  backendHealth: ['backend-health'],
  locations: {
    search: (query: string) => ['locations', 'search', query] as const,
    submitted: (query: string) => ['locations', 'submitted', query] as const,
  },
} as const;

export const aiKeys = {
  status: () => ['ai', 'status'] as const,
  summary: (
    lat: number | null,
    lon: number | null,
    unit: TemperatureUnit,
    period: SummaryPeriod | null,
    localDate: string | null,
  ) => ['ai', 'summary', lat, lon, unit, period, localDate] as const,
};

export const activityKeys = {
  catalog: () => ['activities', 'catalog'] as const,
  plan: (
    lat: number,
    lon: number,
    activity: string,
    date: string,
    duration: number | 'default',
    unit: TemperatureUnit,
  ) => ['activities', 'plan', lat, lon, activity, unit, date, duration] as const,
};

export const historicalKeys = {
  result: (
    lat4: number | null,
    lon4: number | null,
    startDate: string,
    endDate: string,
    unit: TemperatureUnit,
  ) => ['historical', 'result', lat4, lon4, startDate, endDate, unit] as const,
};

export const locationKeys = {
  reverse: (lat: number | null, lon: number | null) => ['locations', 'reverse', lat, lon] as const,
};

export const historyKeys = {
  all: ['history'] as const,
  lists: ['history', 'list'] as const,
  list: (filters: ListParams) => ['history', 'list', filters] as const,
  detail: (id: string) => ['history', 'detail', id] as const,
  mutation: (id: string) => ['history', 'detail', id, 'mutation'] as const,
};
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

export const compareKeys = {
  result: (
    destinations: string[],
    activity: string,
    range: string,
    duration: number | 'default',
    unit: string,
  ) => ['compare', 'result', destinations, activity, range, duration, unit] as const,
  idle: () => ['compare', 'idle'] as const,
};
export const tripKeys = {
  window: (lat: string, lon: string) => ['trip', 'window', lat, lon] as const,
  plan: (signature: string) => ['trip', 'plan', signature] as const,
  overview: (signature: string) => ['trip', 'overview', signature] as const,
};
