import { expect, it } from 'vitest';
import { createClock } from './clock.js';

it.each(['production', 'development'])('ignores fixed weather time in %s', (NODE_ENV) => {
  const before = Date.now();
  const now = createClock({ NODE_ENV, CLOCK_FIXED_ISO: 'unreadable' })().getTime();
  expect(now).toBeGreaterThanOrEqual(before);
  expect(now).toBeLessThanOrEqual(Date.now());
});

it('uses a validated test-only clock and returns new Date objects', () => {
  const CLOCK_FIXED_ISO = '2026-12-19T03:00:00Z';
  const clock = createClock({ NODE_ENV: 'test', CLOCK_FIXED_ISO });
  expect(clock().toISOString()).toBe('2026-12-19T03:00:00.000Z');
  expect(clock()).not.toBe(clock());
  expect(() => createClock({ NODE_ENV: 'test', CLOCK_FIXED_ISO: 'not a date' })).toThrow(
    'valid ISO timestamp',
  );
});
