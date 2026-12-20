import { z } from 'zod';
import { env } from '../../../config/env.js';
import { roundCoordinate } from '../../weather/lib/coordinates.js';
import { cleanText } from '../lib/sanitize.js';

const name = z
  .string()
  .min(1)
  .max(120)
  .transform(cleanText)
  .refine(Boolean, 'Provide a place name');
const timeZone = z
  .string()
  .max(80)
  .refine((zone) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  }, 'Use a recognized time zone');
const latitude = z
  .number()
  .min(-90)
  .max(90)
  .transform((coord) => roundCoordinate(coord, 4));
const longitude = z
  .number()
  .min(-180)
  .max(180)
  .transform((coord) => roundCoordinate(coord, 4));
const unit = z.enum(['celsius', 'fahrenheit']);
export const chatPlace = z.strictObject({
  name,
  admin1: name.nullish(),
  country: name.nullish(),
  countryCode: z
    .string()
    .regex(/^[a-z]{2}$/i)
    .transform((code) => code.toUpperCase())
    .nullish(),
  latitude,
  longitude,
  timezone: timeZone.nullish(),
});
export const chatBody = z.strictObject({
  sessionId: z.uuid().optional(),
  message: z
    .string()
    .describe('1 to ' + env.AI_MAX_USER_MESSAGE_CHARS + ' characters after sanitizing.'),
  context: z
    .strictObject({ unit: unit.default('celsius'), selectedLocation: chatPlace.optional() })
    .optional(),
  locationChoice: chatPlace.optional(),
});

const tagged = z.object({ text: z.string(), untrusted: z.literal(true) });
export const resolvedLocation = z.object({
  name: tagged,
  admin1: tagged.nullable(),
  country: tagged.nullable(),
  countryCode: z.string().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: z.string().nullable(),
  displayName: tagged,
});
export const clarificationSchema = z.object({
  kind: z.literal('location'),
  question: z.string(),
  options: z.array(resolvedLocation).max(5),
  ambiguousFor: z.string().optional(),
});
const nullableString = z.string().nullable();
export const reasonSchema = z.enum([
  'ai_unavailable',
  'ai_timeout',
  'ai_rate_limited',
  'ai_bad_response',
  'grounding_failed',
  'deadline',
]);
const metadata = z.object({
  fetchedAt: z.iso.datetime().nullable(),
  cached: z.boolean(),
  stale: z.boolean(),
  timezone: nullableString,
  localDate: nullableString,
});
export const cardSchema = z.object({
  type: z.enum([
    'current',
    'forecast',
    'hourly',
    'historical',
    'saved',
    'activity',
    'comparison',
    'trip',
  ]),
  title: z.string(),
  location: resolvedLocation.nullable(),
  unit,
  units: z
    .object({
      temperature: z.string(),
      wind: z.string(),
      precipitation: z.string(),
      pressure: z.string(),
      visibility: z.string(),
    })
    .nullable(),
  data: z.record(z.string(), z.unknown()),
  meta: metadata,
});
const count = z.number().int().nonnegative();
export const chatResponse = z.object({
  sessionId: z.uuid(),
  sessionReset: z.boolean(),
  messageId: z.uuid(),
  turn: count,
  mode: z.enum(['ai', 'fallback', 'blocked']),
  degradedReason: reasonSchema.nullable(),
  reply: z.object({ text: z.string().min(1) }),
  clarification: clarificationSchema.nullable(),
  interpretation: z.object({ location: resolvedLocation.nullable(), when: nullableString, unit }),
  cards: z.array(cardSchema).max(3),
  sources: z.array(
    z.object({
      name: z.string(),
      fetchedAt: z.iso.datetime().nullable(),
      cached: z.boolean(),
      stale: z.boolean(),
      location: resolvedLocation.optional(),
    }),
  ),
  toolsUsed: z.array(
    z.object({ name: z.string(), ok: z.boolean(), label: z.string(), durationMs: count }),
  ),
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
export type ChatBody = z.output<typeof chatBody>;
export type ChatPlace = z.output<typeof chatPlace>;
export type ChatResponse = z.output<typeof chatResponse>;
export type Card = z.output<typeof cardSchema>;
export type Clarification = z.output<typeof clarificationSchema>;
export type DegradedReason = z.output<typeof reasonSchema>;
export type ChatEvent =
  | { type: 'session'; data: Pick<ChatResponse, 'sessionId' | 'sessionReset'> }
  | {
      type: 'status';
      data: {
        phase: 'thinking' | 'tool_start' | 'tool_end' | 'verifying';
        label: string;
        tool?: string;
        ok?: boolean;
      };
    };
