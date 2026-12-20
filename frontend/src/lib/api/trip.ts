import { apiFetch } from '@/lib/api';
import {
  tripBody,
  tripResponse,
  tripOverviewResponse,
  windowResponse,
  type TripRequest,
} from '@/types/trip';
export function getTravelWindow(
  { lat, lon }: { lat: number; lon: number },
  { signal }: { signal?: AbortSignal } = {},
) {
  return apiFetch(
    '/api/travel/window?' + new URLSearchParams({ lat: String(lat), lon: String(lon) }),
    windowResponse,
    signal,
  );
}
const post = (value: TripRequest) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(tripBody.parse(value)),
});
export function createTripPlan(value: TripRequest, { signal }: { signal?: AbortSignal } = {}) {
  return apiFetch('/api/travel/plan', tripResponse, signal, post(value));
}
export function getTripOverview(value: TripRequest, { signal }: { signal?: AbortSignal } = {}) {
  return apiFetch('/api/travel/plan/overview', tripOverviewResponse, signal, post(value));
}
