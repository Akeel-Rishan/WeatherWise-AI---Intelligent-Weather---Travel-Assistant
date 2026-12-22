import { z } from 'zod';
import { coordinatesSchema, temperatureUnit, weatherUnits } from '../../weather/weather.schemas.js';
export const summaryQuery = coordinatesSchema.extend({
  unit: temperatureUnit.default('celsius'),
  mode: z.literal('template').optional(),
});
export const summaryDevBody = z.strictObject({
  ...summaryQuery.shape,
  nowIso: z.iso.datetime({ offset: true }).optional(),
  skipLlm: z.boolean().optional(),
  skipCache: z.boolean().optional(),
  includeFacts: z.boolean().optional(),
});
export const summaryResponse = z.object({
  summary: z.object({ text: z.string().min(1) }),
  title: z.string(),
  period: z.enum(['morning', 'afternoon', 'evening', 'night']),
  tips: z
    .array(
      z.object({
        id: z.string(),
        kind: z.enum(['safety', 'umbrella', 'sun', 'heat', 'layers', 'wind', 'timing']),
        text: z.string(),
      }),
    )
    .max(3),
  mode: z.enum(['ai', 'template']),
  degradedReason: z
    .enum([
      'ai_unavailable',
      'ai_timeout',
      'ai_rate_limited',
      'ai_bad_response',
      'grounding_failed',
      'disabled',
      'busy',
      'budget',
    ])
    .nullable(),
  grounding: z.object({
    status: z.enum(['verified', 'unverified', 'not_applicable']),
    claimsChecked: z.number().int().nonnegative(),
    ungroundedCount: z.number().int().nonnegative(),
  }),
  basis: z.object({
    localDate: z.iso.date(),
    localTime: z.string(),
    timezone: z.string(),
    fetchedAt: z.iso.datetime(),
    cached: z.boolean(),
    stale: z.boolean(),
    source: z.literal('Open-Meteo'),
    unit: temperatureUnit,
    units: weatherUnits,
  }),
  generatedAt: z.iso.datetime(),
});
export type SummaryResponse = z.infer<typeof summaryResponse>;
