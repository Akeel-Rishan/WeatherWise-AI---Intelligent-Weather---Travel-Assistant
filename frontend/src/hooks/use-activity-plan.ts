'use client';
import { skipToken, useQuery } from '@tanstack/react-query';
import { getActivityPlan, type PlanParams } from '@/lib/api/activities';
import { activityKeys } from '@/lib/query-keys';
import { roundCoordinate } from '@/lib/format-location';
import { ApiError } from '@/types/api';

export function useActivityPlan(params: PlanParams | null, online = true) {
  const input = params
    ? { ...params, lat: roundCoordinate(params.lat), lon: roundCoordinate(params.lon) }
    : null;
  const key = input
    ? activityKeys.plan(
        input.lat,
        input.lon,
        input.activity,
        input.date ?? 'default',
        input.durationHours ?? 'default',
        input.unit,
      )
    : ['activities', 'idle'];
  return useQuery({
    queryKey: key,
    queryFn:
      input && online
        ? async ({ signal }) => {
            const plan = await getActivityPlan(input, { signal });
            if (
              plan.unit !== input.unit ||
              plan.units.temperature !== (input.unit === 'celsius' ? '°C' : '°F')
            )
              throw new ApiError({
                code: 'INVALID_RESPONSE',
                message: 'Unexpected response from server',
              });
            return plan;
          }
        : skipToken,
    enabled: Boolean(input && online),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: (count, error) =>
      count < 1 &&
      error instanceof ApiError &&
      (error.code === 'NETWORK_ERROR' || (error.status ?? 0) >= 500),
    placeholderData: (previous, old) =>
      old?.queryKey.slice(0, 6).every((part, index) => part === key[index]) ? previous : undefined,
  });
}
