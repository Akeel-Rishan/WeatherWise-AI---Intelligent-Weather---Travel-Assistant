import { afterEach, expect, it, vi } from 'vitest';

import { createRequestQueue } from './rate-limiter.js';

afterEach(() => vi.useRealTimers());

it('serializes request starts one second apart, including after a failure', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
  const schedule = createRequestQueue(1_000);
  const starts: number[] = [];
  const requests = [0, 1, 2].map((index) =>
    schedule(async () => {
      starts.push(performance.now());
      if (index === 0) throw new Error('failed');
    }),
  );
  const completed = Promise.allSettled(requests);

  await vi.advanceTimersByTimeAsync(999);
  expect(starts).toEqual([0]);
  await vi.advanceTimersByTimeAsync(1_001);
  expect(starts).toEqual([0, 1_000, 2_000]);
  expect((await completed).map(({ status }) => status)).toEqual([
    'rejected',
    'fulfilled',
    'fulfilled',
  ]);
});
