import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { fetchJson } from './http-client.js';
import type { RequestScheduler } from './rate-limiter.js';

const url = 'https://provider.example.test/search?lat=6.9271';
const schema = z.object({ ok: z.boolean() });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('aborts timed-out requests and maps the failure without leaking the URL', async () => {
  vi.useFakeTimers();
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('private URL')));
      }),
  );
  vi.stubGlobal('fetch', fetchMock);

  const rejected = expect(fetchJson(url, { schema, timeoutMs: 20 })).rejects.toMatchObject({
    code: 'UPSTREAM_TIMEOUT',
    message: 'The upstream service timed out.',
  });
  await vi.advanceTimersByTimeAsync(20);
  await rejected;
  expect(fetchMock).toHaveBeenCalledOnce();
});

it.each([500, 429])(
  'retries %s once through the scheduler and sends the custom user agent',
  async (status) => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status }))
      .mockResolvedValueOnce(Response.json({ ok: true }));
    const scheduled = vi.fn();
    const schedule: RequestScheduler = (task) => {
      scheduled();
      return task();
    };
    vi.stubGlobal('fetch', fetchMock);

    const success = expect(
      fetchJson(url, { schema, schedule, userAgent: 'WeatherWiseAI/1.0' }),
    ).resolves.toEqual({ ok: true });
    await vi.runAllTimersAsync();
    await success;
    expect(scheduled).toHaveBeenCalledTimes(2);
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get('User-Agent')).toBe(
      'WeatherWiseAI/1.0',
    );
  },
);

it.each([
  [() => new Response('', { status: 404 }), 'An upstream service failed to respond successfully.'],
  [() => new Response('{broken'), 'The upstream service returned invalid JSON.'],
  [() => Response.json({ different: true }), 'The upstream response had an unexpected format.'],
  [() => new Response('x'.repeat(1_048_577)), 'The upstream response exceeded the size limit.'],
])('rejects bad responses without retrying', async (respond, message) => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(respond());
  vi.stubGlobal('fetch', fetchMock);

  await expect(fetchJson(url, { schema })).rejects.toMatchObject({
    code: 'UPSTREAM_ERROR',
    message,
  });
  expect(fetchMock).toHaveBeenCalledOnce();
});
