import { apiFetch } from '@/lib/api';
import { summaryResponseSchema } from '@/types/summary';
import type { TemperatureUnit } from '@/stores/settings-store';

export function getAiSummary(
  { lat, lon, unit }: { lat: number; lon: number; unit: TemperatureUnit },
  { signal }: { signal?: AbortSignal } = {},
) {
  const params = new URLSearchParams({ lat: String(lat), lon: String(lon), unit });
  return apiFetch('/api/ai/summary?' + params, summaryResponseSchema, signal, undefined, 12_000);
}
