import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { createTripPlan, getTripOverview } from '@/lib/api/trip';
import { tripKeys } from '@/lib/query-keys';
import { tripSignature } from '@/lib/trip/search-params';
import { ellaTrip, ellaAi } from '@/test/fixtures/trip/fixtures';
import { ApiError } from '@/types/api';
import type { TripRequest } from '@/types/trip';
import { useTripPlan } from './use-trip-plan';
import { useTripOverview } from './use-trip-overview';

vi.mock('@/lib/api/trip', () => ({ createTripPlan: vi.fn(), getTripOverview: vi.fn() }));
const input: TripRequest = {
  destination: { name: 'Ella', latitude: 6.8667, longitude: 81.0466 },
  tripType: 'hiking_trip',
  when: 'next_3_days',
  unit: 'celsius',
};
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, wrapper: Wrapper };
}
it('starts the same-key overview only once its plan is available', async () => {
  vi.mocked(createTripPlan).mockReset().mockResolvedValue(ellaTrip);
  vi.mocked(getTripOverview).mockReset().mockResolvedValue(ellaAi);
  const { client, wrapper } = setup();
  const { result, rerender } = renderHook(
    ({ request }: { request: TripRequest | null }) => {
      const plan = useTripPlan(request);
      const overview = useTripOverview(request, plan.isSuccess && !plan.isFetching);
      return { plan, overview };
    },
    { wrapper, initialProps: { request: null as TripRequest | null } },
  );
  expect(createTripPlan).not.toHaveBeenCalled();
  expect(getTripOverview).not.toHaveBeenCalled();
  rerender({ request: input });
  await waitFor(() => expect(result.current.overview.data).toEqual(ellaAi));
  expect(client.getQueryData(tripKeys.plan(tripSignature(input)))).toEqual(ellaTrip);
  const calls = vi.mocked(createTripPlan).mock.calls;
  expect(calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  vi.mocked(createTripPlan).mockImplementation(() => new Promise(() => undefined));
  rerender({ request: { ...input, unit: 'fahrenheit' } });
  expect(result.current.plan.data).toBeUndefined();
  expect(result.current.overview.data).toBeUndefined();
  expect(getTripOverview).toHaveBeenCalledTimes(1);
});
it('keeps validation errors out of the retry loop', async () => {
  vi.mocked(createTripPlan)
    .mockReset()
    .mockRejectedValue(
      new ApiError({ code: 'VALIDATION_ERROR', message: 'Invalid trip dates' }, 400),
    );
  const { wrapper } = setup();
  const { result } = renderHook(() => useTripPlan(input), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(createTripPlan).toHaveBeenCalledTimes(1);
});
