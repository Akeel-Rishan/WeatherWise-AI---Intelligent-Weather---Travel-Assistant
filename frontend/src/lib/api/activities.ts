import { apiFetch } from '@/lib/api';
import { activityCatalogSchema, activityPlanSchema } from '@/types/activities';
import type { TemperatureUnit } from '@/stores/settings-store';

export type PlanParams = {
  lat: number;
  lon: number;
  activity: string;
  date?: string;
  durationHours?: number;
  unit: TemperatureUnit;
};
export function getActivityCatalog({ signal }: { signal?: AbortSignal } = {}) {
  return apiFetch('/api/activities', activityCatalogSchema, signal);
}
export function getActivityPlan(params: PlanParams, { signal }: { signal?: AbortSignal } = {}) {
  const query = new URLSearchParams({
    lat: String(params.lat),
    lon: String(params.lon),
    activity: params.activity,
    unit: params.unit,
  });
  if (params.date) query.set('date', params.date);
  if (params.durationHours) query.set('durationHours', String(params.durationHours));
  return apiFetch('/api/activities/plan?' + query, activityPlanSchema, signal);
}
