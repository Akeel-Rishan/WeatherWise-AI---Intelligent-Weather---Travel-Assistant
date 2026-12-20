import { z } from 'zod';
import { activityId } from '@/types/activities';
import { roundCoordinate } from '@/lib/format-location';
import { weatherUnitsSchema as weatherUnits } from '@/types/weather';
const temperatureUnit = z.enum(['celsius', 'fahrenheit']);

const placeText = z
  .string()
  .transform((text) => text.replace(/\p{Cc}/gu, '').trim())
  .pipe(z.string().min(1).max(120));
const point = (min: number, max: number) =>
  z
    .number()
    .min(min)
    .max(max)
    .transform((n) => roundCoordinate(n, 4));
export const comparisonPlace = z.strictObject({
  name: placeText,
  admin1: placeText.optional(),
  country: placeText.optional(),
  countryCode: z
    .string()
    .regex(/^[A-Za-z]{2}$/)
    .transform((s) => s.toUpperCase())
    .optional(),
  latitude: point(-90, 90),
  longitude: point(-180, 180),
});
export const compareBody = z
  .strictObject({
    destinations: z.array(comparisonPlace).min(2).max(5),
    activity: activityId,
    when: z.string().trim().min(1).max(64).optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    durationHours: z.number().int().min(1).max(6).optional(),
    unit: temperatureUnit.default('celsius'),
  })
  .superRefine(({ when, startDate, endDate }, ctx) => {
    if (when && (startDate || endDate))
      ctx.addIssue({
        code: 'custom',
        path: ['when'],
        message: 'Choose a preset or a custom date range.',
      });
    if (!when && (!startDate || !endDate))
      ctx.addIssue({
        code: 'custom',
        path: [startDate ? 'endDate' : 'startDate'],
        message: 'Enter both dates or choose a preset.',
      });
  });
const n = z.number().nullable();
const s = z.string().nullable();
const confidence = z.enum(['high', 'medium', 'low']);
const band = z.enum([
  'highly_suitable',
  'moderate',
  'less_suitable',
  'unfavourable',
  'insufficient_data',
]);
export const destinationStatus = z.enum(['ok', 'insufficient_data', 'unavailable']);
export const comparisonStrength = z.enum(['clear', 'slight', 'tie']);
const relativeLabel = z.enum(['today', 'tomorrow']).nullable();
export const comparisonHazards = z.object({
  thunderstorm: z.array(z.iso.date()),
  heavyRain: z.array(z.iso.date()),
  strongGusts: z.array(z.iso.date()),
  highUv: z.array(z.iso.date()),
  heat: z.array(z.iso.date()),
  lowVisibility: z.array(z.iso.date()),
});
export const comparisonMetrics = z.object({
  temperature: z.object({ avg: n, min: n, max: n, feelsLikeAvg: n }),
  rainChance: z.object({
    peak: n,
    peakAt: z.object({ date: z.iso.date(), time: z.string() }).nullable(),
    avg: n,
  }),
  rainMm: z.object({ total: n }),
  humidity: z.object({ avg: n }),
  wind: z.object({ avg: n, max: n }),
  gust: z.object({ max: n }),
  uv: z.object({ max: n }),
  visibility: z.object({ min: n }),
});
const factors = z.object({ rain: n, temperature: n, wind: n, uv: n, humidity: n, visibility: n });
const day = z.object({ date: z.iso.date(), weekday: z.string(), score: z.number() });
const reason = z.object({
  kind: z.enum(['limiting', 'helping', 'info']),
  factor: z.string(),
  text: z.string(),
  value: z.number().optional(),
  at: z.string().optional(),
});
export const compareDestination = z.object({
  index: z.number().int(),
  name: z.string(),
  admin1: s,
  country: s,
  countryCode: s,
  latitude: z.number(),
  longitude: z.number(),
  timezone: s,
  status: destinationStatus,
  error: z.object({ code: z.string(), message: z.string() }).nullable(),
  rank: n,
  tripScore: n,
  label: band,
  labelText: z.string(),
  confidence,
  coverage: z.object({ daysScored: z.number(), daysRequested: z.number() }),
  bestDay: day.nullable(),
  worstDay: day.nullable(),
  metrics: comparisonMetrics,
  factorScores: factors,
  hazards: comparisonHazards,
  officialWarningsReminder: z.boolean(),
  helping: z.array(reason),
  limiting: z.array(reason),
  stale: z.boolean(),
  fetchedAt: z.iso.datetime().nullable(),
});
export const compareRange = z.object({
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  days: z.number().int().min(1).max(7),
  resolvedFrom: z.enum(['when', 'dates']),
  when: s,
  label: z.string(),
});
export const compareRow = z.object({
  id: z.string(),
  label: z.string(),
  unit: z.string(),
  kind: z.enum(['metric', 'score']),
  values: z.array(
    z.object({ destinationIndex: z.number(), value: n, display: z.string(), detail: s }),
  ),
  bestIndexes: z.array(z.number()),
});
export const compareResponse = z.object({
  activity: z.object({
    id: activityId,
    label: z.string(),
    iconKey: z.string(),
    durationHours: z.number(),
  }),
  range: compareRange,
  availableWindow: z.object({ from: z.iso.date(), to: z.iso.date() }),
  unit: temperatureUnit,
  units: weatherUnits,
  destinations: z.array(compareDestination),
  ranking: z.array(z.number()),
  leader: z.number().nullable(),
  winner: z
    .object({
      index: z.number(),
      name: z.string(),
      strength: comparisonStrength,
      margin: z.number(),
      headline: z.string(),
      reasons: z.array(z.string()),
      confidence,
    })
    .nullable(),
  winnerVs: z.array(z.object({ index: z.number(), reasons: z.array(z.string()) })),
  tradeoffs: z.array(z.object({ index: z.number(), text: z.string() })),
  rows: z.array(compareRow),
  dayMatrix: z.array(
    z.object({
      date: z.iso.date(),
      weekday: z.string(),
      relativeLabel,
      cells: z.array(
        z.object({
          destinationIndex: z.number(),
          score: n,
          label: band,
          labelText: z.string(),
          bestWindow: z.object({ start: z.string(), end: z.string() }).nullable(),
          noWindowReason: s,
          confidence,
        }),
      ),
      bestIndexes: z.array(z.number()),
    }),
  ),
  notes: z.array(z.string()),
  horizonNote: s,
  rules: z.object({
    rulesVersion: z.string(),
    formula: z.string(),
    weights: z.array(
      z.object({
        factor: z.string(),
        label: z.string(),
        weight: z.number(),
      }),
    ),
    activityHours: z.object({ from: z.number(), to: z.number() }),
  }),
  meta: z.object({
    source: z.literal('Open-Meteo'),
    attribution: z.string(),
    generatedAt: z.iso.datetime(),
    anyStale: z.boolean(),
  }),
  disclaimer: z.string(),
});

export type ComparePlace = z.output<typeof comparisonPlace>;
export type CompareRequest = z.output<typeof compareBody>;
export type Comparison = z.output<typeof compareResponse>;
export type Destination = z.output<typeof compareDestination>;
