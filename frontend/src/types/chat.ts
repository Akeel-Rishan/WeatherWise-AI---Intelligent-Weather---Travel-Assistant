import { z } from 'zod';
import { activityBandSchema, activityId } from './activities';
import { tripTypeIds, preferenceIds, slotModes, rainLevels } from './trip';

export const unitSchema = z.enum(['celsius', 'fahrenheit']);
const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);
const tagged = z.object({ text: z.string(), untrusted: z.literal(true) });
export const clarificationOptionSchema = z.object({
  name: tagged,
  admin1: tagged.nullable(),
  country: tagged.nullable(),
  countryCode: z.string().nullable(),
  latitude,
  longitude,
  timezone: z.string().nullable(),
  displayName: tagged,
});
export const chatPlaceSchema = z.strictObject({
  name: z.string().min(1).max(120),
  admin1: z.string().max(120).optional(),
  country: z.string().max(120).optional(),
  countryCode: z.string().optional(),
  latitude,
  longitude,
  timezone: z.string().optional(),
});
export type ChatPlace = z.infer<typeof chatPlaceSchema>;
export type ClarificationOption = z.infer<typeof clarificationOptionSchema>;
export type ChatRequest = {
  sessionId?: string;
  message: string;
  context: { unit: z.infer<typeof unitSchema>; selectedLocation?: ChatPlace };
  locationChoice?: ChatPlace;
};

const units = z.object({
  temperature: z.string(),
  wind: z.string(),
  precipitation: z.string(),
  pressure: z.string(),
  visibility: z.string(),
});
const cardBase = z.object({
  title: z.string(),
  location: clarificationOptionSchema.nullable(),
  unit: unitSchema,
  units: units.nullable(),
  meta: z.object({
    fetchedAt: z.iso.datetime().nullable(),
    cached: z.boolean(),
    stale: z.boolean(),
    timezone: z.string().nullable(),
    localDate: z.iso.date().nullable(),
  }),
});
const num = z.number().nullish(),
  str = z.string().nullish();
const uv = z.object({ label: str }).nullish();
const stats = z
  .object({
    temperature: z
      .object({
        min: z.object({ value: num }).nullish(),
        max: z.object({ value: num }).nullish(),
        mean: num,
      })
      .nullish(),
    rain: z.object({ totalMm: num, rainyDays: num }).nullish(),
    provisionalDays: num,
  })
  .nullish();
const savedRecord = z.object({
  id: z.uuid(),
  location: clarificationOptionSchema.nullish(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  unit: unitSchema,
  summary: str,
  notes: tagged.nullish(),
  stats,
});
const activityWindow = z.object({
  start: z.string(),
  end: z.string(),
  score: z.number().min(0).max(100),
  label: activityBandSchema,
  reasons: z.array(z.string()).optional(),
  metrics: z.object({ rainChanceMax: num, feelsLikeMax: num, windMax: num, uvMax: num }).optional(),
});
const activityData = z.object({
  activity: z.object({ id: z.string(), label: z.string(), durationHours: z.number().optional() }),
  date: z.iso.date().optional(),
  weekday: str,
  relativeLabel: z.enum(['today', 'tomorrow']).nullish(),
  score: num,
  label: activityBandSchema.optional(),
  bestWindow: activityWindow.nullish(),
  blocks: z
    .array(
      z.object({
        time: z.string(),
        score: z.number().nullable(),
        label: activityBandSchema,
        note: str,
      }),
    )
    .optional(),
  hazards: z.record(z.string(), z.boolean()).optional(),
  officialWarningsReminder: z.boolean().optional(),
  horizonNote: str,
  noWindowReason: str,
  disclaimer: z.string(),
  days: z.array(z.object({ date: z.iso.date(), bestWindow: activityWindow.nullable() })).optional(),
  top: z.array(activityWindow.extend({ date: z.iso.date(), weekday: z.string() })).optional(),
  warnings: z.array(z.object({ date: z.iso.date(), type: z.string() })).optional(),
});
export const chatCardSchema = z.discriminatedUnion('type', [
  cardBase.extend({
    type: z.literal('trip'),
    data: z.object({
      trip: z.object({
        startDate: z.iso.date(),
        endDate: z.iso.date(),
        days: z.number().int(),
        label: z.string(),
        when: z.string().nullable(),
        tripType: z.object({ id: z.enum(tripTypeIds), label: z.string() }),
        activities: z.array(z.object({ id: activityId, label: z.string() })),
        preferences: z.array(z.enum(preferenceIds)),
        includeTravelDays: z.boolean(),
      }),
      days: z.array(
        z.object({
          day: z.number(),
          weekday: z.string(),
          date: z.iso.date(),
          high: z.number().nullable(),
          low: z.number().nullable(),
          rainChanceMax: z.number().nullable(),
          condition: z.string().nullable(),
          slots: z.object({
            morning: z.object({ mode: z.enum(slotModes) }),
            afternoon: z.object({ mode: z.enum(slotModes) }),
            evening: z.object({ mode: z.enum(slotModes) }),
          }),
        }),
      ),
      packing: z.object({ essential: z.array(z.string()) }),
      rain: z.object({ level: z.enum(rainLevels) }),
      considerations: z.array(z.string()),
      warnings: z.object({ officialWarningsReminder: z.boolean() }),
      disclaimer: z.string(),
    }),
  }),
  cardBase.extend({
    type: z.literal('comparison'),
    data: z.object({
      activity: z.object({ id: z.string(), label: z.string(), durationHours: z.number() }),
      range: z.object({
        startDate: z.iso.date(),
        endDate: z.iso.date(),
        days: z.number(),
        label: z.string(),
        when: z.string().nullable(),
      }),
      destinations: z
        .array(
          z.object({
            index: z.number(),
            name: tagged,
            place: clarificationOptionSchema,
            rank: z.number().nullable(),
            tripScore: z.number().nullable(),
            label: activityBandSchema,
            avgTemp: z.number().nullable(),
            rainPeak: z.number().nullable(),
            status: z.enum(['ok', 'unavailable', 'insufficient_data']),
          }),
        )
        .min(2)
        .max(5),
      winner: z
        .object({
          name: tagged,
          index: z.number(),
          strength: z.enum(['clear', 'slight', 'tie']),
          margin: z.number(),
        })
        .nullable(),
      officialWarningsReminder: z.boolean(),
      notes: z.array(z.string()),
      disclaimer: z.string(),
    }),
  }),
  cardBase.extend({ type: z.literal('activity'), data: activityData }),
  cardBase.extend({
    type: z.literal('current'),
    data: z.object({
      temperature: num,
      feelsLike: num,
      humidity: num,
      precipitationProbability: num,
      localTime: str,
      isDay: z.boolean().nullish(),
      condition: z.object({ label: str, category: str }).nullish(),
      uvIndex: num,
      uvLevel: uv,
      today: z.object({ high: num, low: num }).nullish(),
      wind: z.object({ speed: num, direction: str }).nullish(),
    }),
  }),
  cardBase.extend({
    type: z.literal('forecast'),
    data: z.object({
      days: z
        .array(
          z.object({
            date: z.iso.date(),
            weekday: str,
            relativeLabel: z.enum(['today', 'tomorrow']).nullish(),
            condition: str,
            high: num,
            low: num,
            rainChanceMax: num,
            rainTotalMm: num,
          }),
        )
        .max(7),
    }),
  }),
  cardBase.extend({
    type: z.literal('hourly'),
    data: z.object({
      date: z.iso.date(),
      rows: z
        .array(
          z.object({
            time: z.string(),
            temperature: num,
            rainChance: num,
            condition: str,
            isDay: z.boolean().nullish(),
          }),
        )
        .max(24),
      summary: z
        .object({
          minTemp: num,
          maxTemp: num,
          totalRainMm: num,
          peakRainChance: z.object({ value: num, time: str }).nullish(),
        })
        .nullish(),
    }),
  }),
  cardBase.extend({
    type: z.literal('historical'),
    data: z.object({
      range: z.object({ startDate: z.iso.date(), endDate: z.iso.date(), days: num }),
      summary: str,
      stats,
    }),
  }),
  cardBase.extend({
    type: z.literal('saved'),
    data: z.union([
      z.object({ record: savedRecord }),
      z.object({ records: z.array(savedRecord).max(10), total: z.number().optional() }),
    ]),
  }),
]);
export type Card = z.infer<typeof chatCardSchema>;
export type CardOf<T extends Card['type']> = Extract<Card, { type: T }>;
export const sourceInfoSchema = z.object({
  name: z.string(),
  fetchedAt: z.iso.datetime().nullable(),
  cached: z.boolean(),
  stale: z.boolean(),
  location: clarificationOptionSchema.optional(),
});
export const toolUsedSchema = z.object({
  name: z.string(),
  ok: z.boolean(),
  label: z.string(),
  durationMs: z.number().nonnegative(),
});
export type SourceInfo = z.infer<typeof sourceInfoSchema>;
export type ToolUsed = z.infer<typeof toolUsedSchema>;
const count = z.number().int().nonnegative();
const session = z.object({ sessionId: z.uuid(), sessionReset: z.boolean() });
export const chatResponseSchema = session.extend({
  messageId: z.uuid(),
  turn: count,
  mode: z.enum(['ai', 'fallback', 'blocked']),
  degradedReason: z
    .enum([
      'ai_unavailable',
      'ai_timeout',
      'ai_rate_limited',
      'ai_bad_response',
      'grounding_failed',
      'deadline',
    ])
    .nullable(),
  reply: z.object({ text: z.string().min(1) }),
  clarification: z
    .object({
      kind: z.literal('location'),
      question: z.string(),
      options: z.array(clarificationOptionSchema).max(5),
    })
    .nullable(),
  interpretation: z.object({
    location: clarificationOptionSchema.nullable(),
    when: z.string().nullable(),
    unit: unitSchema,
  }),
  cards: z.array(chatCardSchema).max(3),
  sources: z.array(sourceInfoSchema),
  toolsUsed: z.array(toolUsedSchema),
  suggestions: z.array(z.string()).max(3),
  grounding: z.object({
    status: z.enum(['verified', 'unverified', 'skipped', 'not_applicable']),
    claimsChecked: count,
    ungroundedCount: count,
  }),
  usage: z.object({
    iterations: count,
    toolCalls: count,
    inputTokens: count.nullable(),
    outputTokens: count.nullable(),
    latencyMs: count,
  }),
  generatedAt: z.iso.datetime(),
});
export type ChatResponse = z.infer<typeof chatResponseSchema>;
export const aiStatusSchema = z.object({
  available: z.boolean(),
  provider: z.enum(['gemini', 'mock', 'unconfigured', 'disabled-by-config']),
  model: z.string().nullable(),
  tools: z.array(z.string()),
  limits: z.object({ maxToolCallsPerRequest: count }),
});
export const statusSchema = z.object({
  phase: z.enum(['thinking', 'tool_start', 'tool_end', 'verifying']),
  label: z.string().optional(),
  tool: z.string().optional(),
  ok: z.boolean().optional(),
});
export const chatEventSchema = z.discriminatedUnion('event', [
  z.object({ event: z.literal('session'), data: session }),
  z.object({ event: z.literal('status'), data: statusSchema }),
  z.object({ event: z.literal('final'), data: chatResponseSchema }),
  z.object({
    event: z.literal('error'),
    data: z.object({
      success: z.literal(false),
      requestId: z.string().optional(),
      status: z.number().optional(),
      retryAfterSeconds: z.number().optional(),
      error: z.object({
        code: z.string(),
        message: z.string(),
        details: z.unknown().optional(),
        retryAfterSeconds: z.number().optional(),
      }),
    }),
  }),
]);
export type ChatEvent = z.infer<typeof chatEventSchema>;
export type ChatProgress = z.infer<typeof statusSchema>;
