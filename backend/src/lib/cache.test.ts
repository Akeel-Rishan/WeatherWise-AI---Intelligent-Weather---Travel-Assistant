import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LruTtlCache } from './cache.js';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => vi.useRealTimers());

it('returns a hit and reloads after the entry TTL expires', async () => {
  const cache = new LruTtlCache<string>(2);
  const load = vi.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second');

  expect(await cache.getOrSet('key', 100, load)).toEqual({ value: 'first', status: 'MISS' });
  expect(await cache.getOrSet('key', 100, load)).toEqual({ value: 'first', status: 'HIT' });
  vi.setSystemTime(101);
  expect(await cache.getOrSet('key', 100, load)).toEqual({ value: 'second', status: 'MISS' });
  expect(load).toHaveBeenCalledTimes(2);
  expect(await cache.stats()).toMatchObject({ hits: 1, misses: 2 });
});

it('shares an in-flight load across ten callers', async () => {
  const cache = new LruTtlCache<string>(2);
  const load = vi.fn(async () => 'matched');
  const pending = Array.from({ length: 10 }, () => cache.getOrSet('same', 100, load));

  expect(await Promise.all(pending)).toEqual(Array(10).fill({ value: 'matched', status: 'MISS' }));
  expect(load).toHaveBeenCalledOnce();
  expect(await cache.stats()).toMatchObject({ coalesced: 9 });
});

it('allows stale reads and stale-if-error only within the retention window', async () => {
  const cache = new LruTtlCache<string>(2, 200);
  const fail = vi.fn().mockRejectedValue(new Error('offline'));
  await cache.set('key', 'old', 100);

  vi.setSystemTime(150);
  expect(await cache.has('key')).toBe(false);
  expect(await cache.get('key', { allowStale: true })).toEqual({ value: 'old', status: 'STALE' });
  expect(await cache.getOrSet('key', 100, fail, { staleIfError: true })).toEqual({
    value: 'old',
    status: 'STALE',
  });
  vi.setSystemTime(301);
  await expect(cache.getOrSet('key', 100, fail, { staleIfError: true })).rejects.toThrow('offline');
});

it('does not cache rejected loads and supports eviction and explicit invalidation', async () => {
  const cache = new LruTtlCache<string>(1);
  const load = vi.fn().mockRejectedValueOnce(new Error('failed')).mockResolvedValueOnce('ok');

  await expect(cache.getOrSet('key', 100, load)).rejects.toThrow('failed');
  expect(await cache.has('key')).toBe(false);
  expect(await cache.getOrSet('key', 100, load)).toEqual({ value: 'ok', status: 'MISS' });
  await cache.set('other', 'value', 100);
  expect(await cache.has('key')).toBe(false);
  await cache.delete('other');
  expect(await cache.has('other')).toBe(false);
  await cache.set('key', 'again', 100);
  await cache.clear();
  expect(await cache.stats()).toMatchObject({ size: 0 });
});
