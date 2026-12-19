import { apiFetch } from '@/lib/api';
import { locationReverseSchema, locationSearchSchema } from '@/types/location';

type SearchOptions = { signal?: AbortSignal; limit?: number; autocomplete?: boolean };

export function searchLocations(
  query: string,
  { signal, limit = 8, autocomplete = true }: SearchOptions = {},
) {
  const params = new URLSearchParams({
    q: query,
    limit: String(limit),
    autocomplete: String(autocomplete),
  });
  return apiFetch(`/api/locations/search?${params}`, locationSearchSchema, signal);
}

export function reverseGeocode(
  lat: number,
  lon: number,
  { signal }: { signal?: AbortSignal } = {},
) {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lon) });
  return apiFetch(`/api/locations/reverse?${params}`, locationReverseSchema, signal);
}
