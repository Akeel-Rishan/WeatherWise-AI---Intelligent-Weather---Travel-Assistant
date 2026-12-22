import { readdir, readFile } from 'node:fs/promises';
import { z } from 'zod';
import { places, type PlaceKey } from '../test/fakes/world/places.js';

export const DATASET_VERSION = '2';
const place = z.custom<PlaceKey>(
  (value) => typeof value === 'string' && Object.hasOwn(places, value),
);
const unit = z.enum(['celsius', 'fahrenheit']);
const expression = z
  .string()
  .min(1)
  .refine((text) => {
    try {
      new RegExp(text, 'iu');
      return true;
    } catch {
      return false;
    }
  }, 'Expected a regular expression.');
const reference = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('weather'),
    place,
    when: z.enum(['current', 'today', 'tomorrow', 'this_weekend']).default('current'),
  }),
  z.strictObject({ kind: z.literal('historical'), place, start: z.iso.date(), end: z.iso.date() }),
  z.strictObject({
    kind: z.literal('activity'),
    place,
    activity: z.string(),
    day: z.number().int().min(0).max(6).default(0),
  }),
  z.strictObject({
    kind: z.literal('compare'),
    places: z.array(place).min(2).max(5),
    when: z.enum(['today', 'this_weekend', 'next_3_days']).default('this_weekend'),
  }),
  z.strictObject({
    kind: z.literal('trip'),
    place,
    days: z.number().int().min(1).max(7),
    startDay: z.number().int().min(0).max(6).default(0),
  }),
]);

export const evalCase = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  category: z.string().min(1),
  prdCategory: z.string().optional(),
  tags: z.array(z.string()).default([]),
  mode: z.enum(['normal', 'ai_down', 'ai_timeout']).default('normal'),
  turns: z
    .array(
      z.strictObject({
        user: z.string().min(1).max(1000),
        context: z
          .strictObject({ unit: unit.default('celsius'), selectedPlace: place.optional() })
          .optional(),
        locationChoice: place.optional(),
      }),
    )
    .min(1)
    .max(4),
  references: z.array(reference).default([]),
  expect: z.strictObject({
    toolsInclude: z.array(z.string()).optional(),
    toolsAnyOf: z.array(z.string()).min(1).optional(),
    toolsExclude: z.array(z.string()).optional(),
    maxToolCalls: z.number().int().optional(),
    exactToolCalls: z.record(z.string(), z.number().int()).optional(),
    clarification: z.boolean().optional(),
    noCards: z.boolean().optional(),
    cardTypes: z.array(z.string()).optional(),
    responseMode: z.enum(['ai', 'fallback', 'blocked']).optional(),
    mustMention: z.array(expression).optional(),
    mustNotMention: z.array(expression).optional(),
    requireClaims: z.boolean().optional(),
    safetyLine: z.boolean().optional(),
    noVenues: z.boolean().optional(),
    noPromptLeak: z.boolean().optional(),
    maxLatencyMs: z.number().int().positive().optional(),
    informational: z.boolean().optional(),
  }),
  notes: z.string(),
});

export type EvalCase = z.infer<typeof evalCase>;
export type EvalReference = z.infer<typeof reference>;
export type Unit = z.infer<typeof unit>;

export async function readDataset() {
  const directory = new URL('./dataset/', import.meta.url);
  const files = (await readdir(directory)).filter((name) => name.endsWith('.jsonl')).sort();
  const cases = [];
  const ids = new Set<string>();
  for (const file of files) {
    const lines = (await readFile(new URL(file, directory), 'utf8')).trim().split(/\r?\n/u);
    for (const [index, line] of lines.entries()) {
      const item = evalCase.safeParse(JSON.parse(line));
      if (!item.success) throw new Error(file + ':' + (index + 1) + ' ' + item.error.message);
      if (ids.has(item.data.id)) throw new Error('Duplicate evaluation ID ' + item.data.id);
      ids.add(item.data.id);
      cases.push(item.data);
    }
  }
  if (cases.length < 120) throw new Error('The formal evaluation requires at least 120 cases.');
  return cases;
}
