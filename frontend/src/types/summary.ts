import { z } from 'zod';
import { weatherUnitsSchema } from './weather';

export const summaryResponseSchema = z.object({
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
    unit: z.enum(['celsius', 'fahrenheit']),
    units: weatherUnitsSchema,
  }),
  generatedAt: z.iso.datetime(),
});
export type AiSummary = z.infer<typeof summaryResponseSchema>;
export type SummaryPeriod = AiSummary['period'];
export type SummaryTipKind = AiSummary['tips'][number]['kind'];
