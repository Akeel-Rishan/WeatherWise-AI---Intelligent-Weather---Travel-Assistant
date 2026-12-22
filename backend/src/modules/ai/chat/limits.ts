import { AppError } from '../../../utils/AppError.js';

const dayMs = 86_400_000;
export function createDailyCap(
  max: number,
  now = Date.now,
  message = 'Daily message limit reached. Try again tomorrow.',
) {
  const counts = new Map<string, number>();
  let day = -1;
  function getDay(ip: string) {
    const current = Math.floor(now() / dayMs);
    if (current !== day) {
      counts.clear();
      day = current;
    }
    return counts.get(ip) ?? 0;
  }
  return {
    check(ip: string) {
      if (max && getDay(ip) >= max)
        throw new AppError('RATE_LIMITED', message, {
          retryAfterSeconds: Math.max(1, Math.ceil(((day + 1) * dayMs - now()) / 1000)),
        });
    },
    increment(ip: string) {
      if (max) counts.set(ip, getDay(ip) + 1);
    },
    count: getDay,
  };
}

export function busyError() {
  return AppError.unavailable('The assistant is busy. Please try again in a moment.');
}
export function createConcurrencyGate(max: number) {
  let inflight = 0;
  return {
    acquire() {
      if (inflight >= max) throw busyError();
      inflight++;
      let released = false;
      return () => {
        if (!released) {
          released = true;
          inflight--;
        }
      };
    },
  };
}
