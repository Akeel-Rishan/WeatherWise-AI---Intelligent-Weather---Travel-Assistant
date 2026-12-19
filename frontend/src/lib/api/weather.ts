import { apiFetch } from '@/lib/api';
import type { TemperatureUnit } from '@/stores/settings-store';
import { hourlyWeatherSchema, weatherOverviewSchema } from '@/types/weather';

type OverviewInput = {
  lat: number;
  lon: number;
  unit: TemperatureUnit;
  days: number;
  hours: number;
};

export function getWeatherOverview(
  { lat, lon, unit, days, hours }: OverviewInput,
  { signal }: { signal?: AbortSignal } = {},
) {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    unit,
    days: String(days),
    hours: String(hours),
  });
  return apiFetch(`/api/weather/overview?${params}`, weatherOverviewSchema, signal);
}

export function getHourlyForDate(
  { lat, lon, unit, date }: Pick<OverviewInput, 'lat' | 'lon' | 'unit'> & { date: string },
  { signal }: { signal?: AbortSignal } = {},
) {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lon), unit, date });
  return apiFetch(
    `/api/weather/hourly?${params}`,
    hourlyWeatherSchema.refine((result) => result.date === date),
    signal,
  );
}
