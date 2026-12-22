import { z } from 'zod';

import { REQUEST_ID_HEADER } from '../../config/constants.js';
import { successEnvelope } from '../../docs/openapi.js';
import { requestIdSchema } from '../../middleware/requestId.js';

export const healthValidation = { query: z.object({}) };

export const healthRequest = {
  ...healthValidation,
  headers: z.object({ [REQUEST_ID_HEADER]: requestIdSchema.optional() }),
};

const livenessData = z.object({
  status: z.literal('ok'),
  service: z.literal('weatherwise-api'),
  uptime: z.number().nonnegative(),
  timestamp: z.iso.datetime(),
  version: z.string().min(1),
  commit: z.string().min(1),
  startedAt: z.iso.datetime(),
  environment: z.enum(['production', 'development', 'test']),
});

const readinessData = z.object({
  status: z.literal('ok'),
  database: z.literal('up'),
  latencyMs: z.number().nonnegative(),
  databaseTiming: z.object({ latencyMs: z.number().nonnegative() }),
});

export const livenessResponse = successEnvelope(livenessData);
export const readinessResponse = successEnvelope(readinessData);

export type LivenessData = z.infer<typeof livenessData>;
export type ReadinessData = z.infer<typeof readinessData>;
