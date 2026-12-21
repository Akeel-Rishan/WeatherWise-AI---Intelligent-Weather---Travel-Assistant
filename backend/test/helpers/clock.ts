import { vi } from 'vitest';

export const TEST_NOW = '2026-12-19T03:00:00Z';
export const pinnedClock = () => new Date(TEST_NOW);

export async function withPinnedClock<T>(instant: string, run: () => T | Promise<T>) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(instant));
  try {
    return await run();
  } finally {
    vi.useRealTimers();
  }
}
