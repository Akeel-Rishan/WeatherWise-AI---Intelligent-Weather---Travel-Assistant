import { z } from 'zod';

export const mockMode = z.strictObject({
  mode: z.enum([
    'script',
    'unavailable',
    'timeout',
    'rate_limited',
    'bad_response',
    'ungrounded',
    'slow',
  ]),
  ms: z.number().int().min(0).max(10_000).optional(),
});
