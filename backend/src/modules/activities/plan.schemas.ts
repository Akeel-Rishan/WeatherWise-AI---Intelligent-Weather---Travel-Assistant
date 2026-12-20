import { z } from 'zod';
import { coordinatesSchema, temperatureUnit, weatherUnits } from '../weather/weather.schemas.js';
import { activityIds } from './activity-profiles.js';

export const activityId = z.enum(activityIds);
const localDate = z.iso.date();
export const planQuery = coordinatesSchema.extend({
  activity: activityId,
  date: localDate.optional(),
  durationHours: z.coerce.number().int().min(1).max(6).optional(),
  unit: temperatureUnit.default('celsius'),
  outlook: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
});
const label = z.enum([
  'highly_suitable',
  'moderate',
  'less_suitable',
  'unfavourable',
  'insufficient_data',
]);
const confidence = z.enum(['high', 'medium', 'low']);
const daylight = z.enum(['required', 'preferred', 'not_needed']);
const typical = z.object({ from: z.number(), to: z.number() });
const numeric = z.number().nullable();
const labels = { label, labelText: z.string() };
const timed = z.object({ start: z.string(), end: z.string() });
const relativeLabel = z.enum(['today', 'tomorrow']).nullable();
const risk = z.object({
  thunderstorm: z.boolean(),
  heavyRain: z.boolean(),
  strongGusts: z.boolean(),
  highUv: z.boolean(),
  heat: z.boolean(),
  lowVisibility: z.boolean(),
});
const reason = z.object({
  kind: z.enum(['limiting', 'helping', 'info']),
  factor: z.string(),
  text: z.string(),
  value: z.number().optional(),
  at: z.string().optional(),
});
const metric = z.object({
  feelsLikeMin: numeric,
  feelsLikeMax: numeric,
  rainChanceMax: numeric,
  rainMm: numeric,
  windMax: numeric,
  gustMax: numeric,
  uvMax: numeric,
  humidityMax: numeric,
  visibilityMin: numeric,
});
const window = timed.extend({
  score: z.number(),
  ...labels,
  confidence,
  reasons: z.array(reason),
  metrics: metric,
});
const block = timed.extend({
  score: numeric,
  ...labels,
  eligible: z.boolean(),
  ineligibleReason: z.string().nullable(),
  confidence,
  reasons: z.array(reason),
  metrics: metric,
});
const hour = z.object({
  time: z.string(),
  eligible: z.boolean(),
  ineligibleReason: z.string().nullable(),
  daylight: z.boolean(),
  score: numeric,
  confidence,
  coverage: z.number(),
  factors: z.object({
    temperature: numeric,
    rain: numeric,
    wind: numeric,
    uv: numeric,
    humidity: numeric,
    visibility: numeric,
  }),
  capsApplied: z.array(z.string()),
  temperature: numeric,
  feelsLike: numeric,
  rainChance: numeric,
  rainMm: numeric,
  windSpeed: numeric,
  windGusts: numeric,
  uvIndex: numeric,
  humidity: numeric,
  visibilityKm: numeric,
  condition: z.string(),
});
export const catalogResponse = z.object({
  rulesVersion: z.string(),
  activities: z.array(
    z.object({
      id: activityId,
      label: z.string(),
      iconKey: z.string(),
      description: z.string(),
      defaultDurationHours: z.number(),
      hours: typical,
      daylight,
    }),
  ),
});
export const planResponse = z.object({
  activity: z.object({
    id: activityId,
    label: z.string(),
    iconKey: z.string(),
    durationHours: z.number(),
  }),
  location: z.object({
    latitude: z.number(),
    longitude: z.number(),
    timezone: z.string(),
    timezoneAbbreviation: z.string().nullable(),
    utcOffsetSeconds: z.number(),
    elevation: numeric,
  }),
  date: localDate,
  weekday: z.string(),
  relativeLabel,
  dayOffset: z.number(),
  unit: temperatureUnit,
  units: weatherUnits,
  summary: z.object({
    score: numeric,
    ...labels,
    headline: z.string(),
    bestWindow: window.nullable(),
    noWindowReason: z.string().nullable(),
    confidence,
    horizonNote: z.string().nullable(),
    hazards: risk,
    officialWarningsReminder: z.boolean(),
  }),
  windows: z.array(window).max(3),
  blocks: z.array(block),
  hours: z.array(hour),
  outlook: z
    .array(
      z.object({
        date: localDate,
        weekday: z.string(),
        relativeLabel,
        bestScore: numeric,
        bestLabel: label,
        bestWindow: timed.nullable(),
        confidence,
      }),
    )
    .max(7)
    .optional(),
  rules: z.object({
    rulesVersion: z.string(),
    weights: z.array(z.object({ factor: z.string(), label: z.string(), weight: z.number() })),
    idealTemperature: z.object({ min: z.number(), max: z.number() }),
    daylight,
    hours: typical,
    windowFormula: z.string(),
    bands: z.array(z.object({ min: z.number(), id: label, label: z.string() })),
  }),
  meta: z.object({
    source: z.literal('Open-Meteo'),
    attribution: z.string(),
    fetchedAt: z.iso.datetime(),
    cached: z.boolean(),
    stale: z.boolean(),
    localDate,
    localTime: z.string(),
  }),
  disclaimer: z.string(),
});
