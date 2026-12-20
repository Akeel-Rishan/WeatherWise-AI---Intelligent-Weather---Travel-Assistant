import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { compareDestinations } from '@/lib/api/compare';
import { compareKeys } from '@/lib/query-keys';
import { DESTINATION_PRESETS } from '@/lib/compare/presets';
import { compareResponse, type CompareRequest } from '@/types/compare';
import { ApiError } from '@/types/api';
import captured from '@/test/fixtures/weather/destination-comparison.json';
import { useDestinationCompare } from './use-destination-compare';

vi.mock('@/lib/api/compare', () => ({ compareDestinations: vi.fn() }));
const get = vi.mocked(compareDestinations);
const result = compareResponse.parse(captured);
const input = {
  destinations: DESTINATION_PRESETS[0].destinations,
  activity: 'sightseeing',
  when: 'next_3_days',
  unit: 'celsius',
} satisfies CompareRequest;
beforeEach(() => {
  get.mockReset();
});

function setup(initial: CompareRequest | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return {
    client,
    ...renderHook(({ params }) => useDestinationCompare(params), {
      initialProps: { params: initial },
      wrapper: Wrapper,
    }),
  };
}
it('waits for a second destination and does not retry validation errors', async () => {
  get.mockRejectedValue(
    new ApiError({ code: 'VALIDATION_ERROR', message: 'Shared dates unavailable.' }, 400),
  );
  const hook = setup({ ...input, destinations: input.destinations.slice(0, 1) });
  expect(get).not.toHaveBeenCalled();
  hook.rerender({ params: input });
  await waitFor(() => expect(hook.result.current.isError).toBe(true));
  expect(get).toHaveBeenCalledOnce();
  hook.client.clear();
});
it.each([
  { unit: 'fahrenheit' as const },
  { when: 'tomorrow' },
  { durationHours: 2 },
  { activity: 'hiking' },
  { destinations: [...input.destinations].reverse() },
])('does not show previous results after %j and cancels on unmount', async (patch) => {
  get.mockResolvedValueOnce(result).mockImplementationOnce(() => new Promise(() => undefined));
  const hook = setup(input);
  await waitFor(() => expect(hook.result.current.data).toBe(result));
  const key = compareKeys.result(
    input.destinations.map((place) => place.latitude.toFixed(4) + ':' + place.longitude.toFixed(4)),
    'sightseeing',
    'next_3_days',
    'default',
    'celsius',
  );
  expect(hook.client.getQueryData(key)).toBe(result);
  hook.rerender({ params: { ...input, ...patch } });
  expect(hook.result.current.data).toBeUndefined();
  const signal = get.mock.calls.at(-1)?.[1]?.signal;
  hook.unmount();
  expect(signal?.aborted).toBe(true);
  hook.client.clear();
});
