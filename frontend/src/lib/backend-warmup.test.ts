import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBackendWarmup } from './backend-warmup';

const origin = 'http://localhost:4100';
const health = () => new Response('{}', { headers: { 'content-type': 'application/json' } });

afterEach(() => vi.useRealTimers());

describe('backend warm-up gate', () => {
  it('shares one probe and rearms after a long idle period', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async () => health());
    const gate = createBackendWarmup(origin, 8000, fetcher);
    await Promise.all([gate.ensure(), gate.ensure(), gate.ensure()]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(600001);
    await gate.ensure();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('retries a proxy response and a network error, then accepts a JSON health response', async () => {
    vi.useFakeTimers();
    const fetcher = vi
      .fn(async () => health())
      .mockResolvedValueOnce(new Response('Loading', { status: 503 }))
      .mockRejectedValueOnce(new TypeError('Network unavailable'));
    const gate = createBackendWarmup(origin, 8000, fetcher);
    const ready = gate.ensure();
    expect(gate.snapshot().status).toBe('warming');
    await vi.advanceTimersByTimeAsync(6000);
    await ready;
    expect(gate.snapshot().status).toBe('ready');
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('gives up after the budget, allows the request to proceed, and supports retry', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async () => new Response('Loading', { status: 502 }));
    const gate = createBackendWarmup(origin, 8000, fetcher);
    const ready = gate.ensure();
    await vi.advanceTimersByTimeAsync(8000);
    await ready;
    expect(gate.snapshot().status).toBe('failed');
    await gate.ensure();
    fetcher.mockResolvedValueOnce(new Response('', { status: 404 }));
    await gate.retry();
    expect(gate.snapshot().status).toBe('ready');
  });

  it('keeps the production wait active through a twelve-second proxy wake', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async () => health());
    for (let i = 0; i < 4; i++) fetcher.mockResolvedValueOnce(new Response('Wake in progress'));
    const gate = createBackendWarmup(origin, 90_000, fetcher);
    const ready = gate.ensure();
    await vi.advanceTimersByTimeAsync(11_999);
    expect(gate.snapshot().status).toBe('warming');
    await vi.advanceTimersByTimeAsync(1);
    await ready;
    expect(gate.snapshot().status).toBe('ready');
  });

  it('cancels a caller without canceling the shared operation', async () => {
    const controller = new AbortController();
    const fetcher = vi.fn(async () => health());
    const gate = createBackendWarmup(origin, 8000, fetcher);
    const aborted = gate.ensure({ signal: controller.signal });
    const observed = expect(aborted).rejects.toHaveProperty('name', 'AbortError');
    controller.abort();
    await observed;
    await gate.ensure();
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('does not probe when disabled', async () => {
    const fetcher = vi.fn();
    await createBackendWarmup(origin, 0, fetcher).ensure();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
