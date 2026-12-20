import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { getActivityPlan, type PlanParams } from '@/lib/api/activities';
import { activityKeys } from '@/lib/query-keys';
import fixture from '@/test/fixtures/weather/cricket-plan.json';
import { activityPlanSchema } from '@/types/activities';
import { ApiError } from '@/types/api';
import { useActivityPlan } from './use-activity-plan';

vi.mock('@/lib/api/activities', () => ({ getActivityPlan: vi.fn() }));
const request = vi.mocked(getActivityPlan);
const plan = activityPlanSchema.parse(fixture);
const input = {
  lat: 6.92711,
  lon: 79.86119,
  activity: 'cricket',
  unit: 'celsius',
} satisfies PlanParams;

beforeEach(() => {
  request.mockReset();
});

function setup(params: PlanParams | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return {
    client,
    ...renderHook(({ params, online }) => useActivityPlan(params, online), {
      initialProps: { params, online: true },
      wrapper: Wrapper,
    }),
  };
}

it('waits for valid input and does not retry a server date validation error', async () => {
  request.mockRejectedValue(
    new ApiError(
      { code: 'VALIDATION_ERROR', message: 'Date must be between the forecast dates' },
      400,
    ),
  );
  const { result, rerender } = setup(null);
  expect(result.current.fetchStatus).toBe('idle');
  rerender({ params: input, online: false });
  expect(request).not.toHaveBeenCalled();
  rerender({ params: input, online: true });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(request).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledWith(
    { ...input, lat: 6.9271, lon: 79.8612 },
    { signal: expect.any(AbortSignal) },
  );
});

it.each([
  [{ date: '2026-12-22' }, true],
  [{ durationHours: 1 }, true],
  [{ unit: 'fahrenheit' }, false],
  [{ activity: 'running' }, false],
  [{ lat: 7.29 }, false],
] satisfies [Partial<PlanParams>, boolean][])(
  'retains results only across dates and durations (%j)',
  async (changes, keep) => {
    request.mockResolvedValueOnce(plan).mockImplementationOnce(() => new Promise(() => undefined));
    const { client, result, rerender, unmount } = setup(input);
    await waitFor(() => expect(result.current.data).toBe(plan));
    expect(
      client.getQueryData(
        activityKeys.plan(6.9271, 79.8612, 'cricket', 'default', 'default', 'celsius'),
      ),
    ).toBe(plan);
    rerender({ params: { ...input, ...changes }, online: true });
    expect(result.current.isPlaceholderData).toBe(keep);
    expect(result.current.data).toBe(keep ? plan : undefined);
    const signal = request.mock.calls.at(-1)?.[1]?.signal;
    unmount();
    expect(signal?.aborted).toBe(true);
    client.clear();
  },
);
