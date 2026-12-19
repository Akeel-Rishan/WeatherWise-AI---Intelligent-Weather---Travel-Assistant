import { apiFetch } from '@/lib/api';
import type { TemperatureUnit } from '@/lib/default-unit';
import { historicalWeatherSchema } from '@/types/historical';

export type HistoricalRequest = {
  lat: number;
  lon: number;
  startDate: string;
  endDate: string;
  unit: TemperatureUnit;
};

export function getHistoricalWeather(
  { lat, lon, startDate, endDate, unit }: HistoricalRequest,
  { signal }: { signal?: AbortSignal } = {},
) {
  const search = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    startDate,
    endDate,
    unit,
  });
  return apiFetch(
    `/api/weather/historical?${search}`,
    historicalWeatherSchema.refine(
      (value) =>
        value.range.startDate === startDate &&
        value.range.endDate === endDate &&
        value.unit === unit,
    ),
    signal,
  );
}
