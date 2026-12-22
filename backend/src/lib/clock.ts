import { z } from 'zod';
import { isTestEnv } from './test-env.js';

export function createClock(env: NodeJS.ProcessEnv = process.env) {
  if (!isTestEnv(env) || !env.CLOCK_FIXED_ISO) return () => new Date();
  const value = z.iso.datetime({ offset: true }).safeParse(env.CLOCK_FIXED_ISO);
  if (!value.success || !Number.isFinite(Date.parse(value.data))) {
    throw new Error('CLOCK_FIXED_ISO must be a valid ISO timestamp.');
  }
  const instant = Date.parse(value.data);
  return () => new Date(instant);
}

export const currentTime = createClock();
