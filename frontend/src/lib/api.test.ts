import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { apiFetch } from './api';

const path = '/test';
const schema = z.string();

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([
  ['12', 12],
  [new Date('2030-01-01T00:00:06Z').toUTCString(), 6],
  [undefined, 7],
])(
  'reads Retry-After %s with envelope fallback and request ID precedence',
  async (header, seconds) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-01-01T00:00:00Z'));
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            success: false,
            error: {
              code: 'RATE_LIMITED',
              message: 'Wait',
              details: { limit: 3 },
              retryAfterSeconds: 7,
            },
            requestId: 'envelope-id',
          },
          {
            status: 429,
            headers: { 'X-Request-Id': 'header-id', ...(header ? { 'Retry-After': header } : {}) },
          },
        ),
      ),
    );
    await expect(apiFetch(path, schema)).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      status: 429,
      requestId: 'envelope-id',
      retryAfterSeconds: seconds,
      details: { limit: 3 },
    });
  },
);

it('uses the request header ID for an unreadable success response', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('oops', { headers: { 'X-Request-Id': 'header-id' } })),
  );
  await expect(apiFetch(path, schema)).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
    requestId: 'header-id',
  });
});

it('distinguishes a network failure, a canceled request, and a timeout', async () => {
  vi.useFakeTimers();
  const fetch = vi.fn(
    (_url: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
      }),
  );
  fetch.mockRejectedValueOnce(new TypeError('offline'));
  vi.stubGlobal('fetch', fetch);
  await expect(apiFetch(path, schema)).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

  const controller = new AbortController();
  const stopped = expect(apiFetch(path, schema, controller.signal)).rejects.toMatchObject({
    code: 'ABORTED',
  });
  controller.abort();
  await stopped;
  expect(fetch.mock.calls[1][1].signal?.aborted).toBe(true);

  const timeout = expect(apiFetch(path, schema)).rejects.toMatchObject({ code: 'TIMEOUT' });
  await vi.advanceTimersByTimeAsync(15_000);
  await timeout;
  expect(vi.getTimerCount()).toBe(0);
});
