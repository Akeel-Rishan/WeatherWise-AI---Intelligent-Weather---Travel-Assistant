import { z } from 'zod';
import { activityId } from '@/types/activities';
import { comparisonPlace } from '@/types/compare';
import {
  weatherUnitsSchema as weatherUnits,
  weatherConditionSchema as condition,
} from '@/types/weather';

const temperatureUnit = z.enum(['celsius', 'fahrenheit']);
export const tripTypeIds = [
  'family_vacation',
  'solo_travelling',
  'adventure_travel',
  'business_travel',
  'beach_holiday',
  'hiking_trip',
  'sightseeing',
  'road_trip',
] as const;
export const preferenceIds = [
  'avoid_rain',
  'avoid_heat',
  'early_riser',
  'with_children',
  'carry_light',
] as const;
export const slotIds = ['morning', 'afternoon', 'evening'] as const;
export const slotModes = ['outdoor', 'flexible', 'indoor', 'travel', 'passed'] as const;

export const tripBody = z
  .strictObject({
    destination: comparisonPlace,
    tripType: z.enum(tripTypeIds),
    activities: z.array(activityId).max(4).default([]),
    preferences: z.array(z.enum(preferenceIds)).max(5).default([]),
    includeTravelDays: z.boolean().default(false),
    when: z.string().trim().min(1).max(64).optional(),
    startDate: z.iso.date().optional(),
    days: z.number().int().min(1).max(7).optional(),
    unit: temperatureUnit.default('celsius'),
  })
  .superRefine((value, ctx) => {
    if (
      value.when
        ? value.startDate !== undefined || value.days !== undefined
        : !value.startDate || !value.days
    )
      ctx.addIssue({
        code: 'custom',
        path: [value.when ? 'when' : value.startDate ? 'days' : 'startDate'],
        message: 'Choose a forecast period or supply a start date and trip length.',
      });
  });
const n = z.number().nullable(),
  s = z.string().nullable(),
  date = z.iso.date();
const relativeLabel = z.enum(['today', 'tomorrow']).nullable();
const timed = z.object({ from: z.string(), to: z.string() });
export const windowResponse = z.object({
  timezone: z.string(),
  localDate: date,
  dates: z.array(z.object({ date, weekday: z.string(), relativeLabel })),
  maxDays: z.number(),
  maxActivities: z.number(),
  tripTypes: z.array(
    z.object({
      id: z.enum(tripTypeIds),
      label: z.string(),
      iconKey: z.string(),
      defaults: z.array(activityId),
    }),
  ),
});
export const packingCategories = [
  'clothing',
  'rain_protection',
  'sun_heat',
  'footwear',
  'activity_gear',
  'essentials',
] as const;
export const priorities = ['essential', 'recommended', 'optional'] as const;
export const packingItem = z.object({
  id: z.string(),
  category: z.enum(packingCategories),
  label: z.string(),
  priority: z.enum(priorities),
  quantityHint: s,
  reason: z.string(),
});
const hazards = z.object({
  thunderstorm: z.boolean(),
  heavyRain: z.boolean(),
  strongGusts: z.boolean(),
  highUv: z.boolean(),
  heat: z.boolean(),
  lowVisibility: z.boolean(),
});
const slotMetrics = z.object({
  feelsLikeMin: n,
  feelsLikeMax: n,
  rainChanceMax: n,
  rainPeakAt: s,
  rainMm: n,
  windMax: n,
  gustMax: n,
  uvMax: n,
  humidityAvg: n,
  visibilityMin: n,
  thunderstorm: z.boolean(),
  condition: condition.nullable(),
  darkShare: n,
});
const slot = z.object({
  kind: z.enum(['activity', 'travel']),
  mode: z.enum(slotModes),
  score: n,
  from: z.string(),
  to: z.string(),
  bestActivity: s,
  metrics: slotMetrics,
  reasons: z.array(z.string()),
  travelNote: s,
  suggestions: z.array(
    z.object({
      kind: z.enum(['idea', 'planned']),
      text: z.string(),
      activityId: z.string().optional(),
    }),
  ),
});
export const tripDay = z.object({
  day: z.number(),
  date,
  weekday: z.string(),
  relativeLabel,
  condition: condition.nullable(),
  high: n,
  low: n,
  feelsLikeHigh: n,
  feelsLikeLow: n,
  rainChanceMax: n,
  rainTotalMm: n,
  windMax: n,
  gustMax: n,
  uvMax: n,
  uvLevel: s,
  sunrise: s,
  sunset: s,
  hazards,
  tags: z.array(z.string()),
  headline: z.string(),
  planB: z.boolean(),
  slots: z.object({ morning: slot, afternoon: slot, evening: slot }),
});
export const rainLevels = ['none', 'low', 'moderate', 'high'] as const;
export const tripResponse = z.object({
  destination: comparisonPlace.extend({
    admin1: s,
    country: s,
    countryCode: s,
    timezone: z.string(),
    timezoneAbbreviation: s,
    utcOffsetSeconds: z.number(),
    elevation: n,
  }),
  trip: z.object({
    startDate: date,
    endDate: date,
    days: z.number(),
    label: z.string(),
    resolvedFrom: z.enum(['when', 'dates']),
    when: s,
    tripType: z.object({ id: z.enum(tripTypeIds), label: z.string() }),
    activities: z.array(z.object({ id: activityId, label: z.string(), iconKey: z.string() })),
    activitiesDefaulted: z.boolean(),
    preferences: z.array(z.enum(preferenceIds)),
    includeTravelDays: z.boolean(),
  }),
  availableWindow: z.object({ from: date, to: date }),
  unit: temperatureUnit,
  units: weatherUnits,
  days: z.array(tripDay),
  highlights: z.array(
    z.object({
      activityId: z.string(),
      activity: z.string(),
      date,
      weekday: z.string(),
      start: z.string(),
      end: z.string(),
      score: z.number(),
      labelText: z.string(),
      text: z.string(),
    }),
  ),
  packing: z.object({
    groups: z.array(
      z.object({
        category: z.enum(packingCategories),
        label: z.string(),
        items: z.array(packingItem),
      }),
    ),
    counts: z.object({
      essential: z.number(),
      recommended: z.number(),
      optional: z.number(),
      total: z.number(),
    }),
    carryLightApplied: z.boolean(),
  }),
  rainPreparation: z.object({
    level: z.enum(rainLevels),
    peakChance: n,
    peakWeekday: s,
    tips: z.array(z.string()),
    packingItemIds: z.array(z.string()),
    rainDays: z.array(
      z.object({
        date,
        weekday: z.string(),
        relativeLabel,
        peakChance: n,
        peakAt: s,
        totalMm: n,
        windows: z.array(timed),
      }),
    ),
  }),
  considerations: z.array(
    z.object({
      kind: z.string(),
      severity: z.enum(['info', 'caution']),
      text: z.string(),
      dates: z.array(date),
    }),
  ),
  alternatives: z.array(
    z.object({
      trigger: z.enum(['rain', 'heat', 'cold', 'wind']),
      text: z.string(),
      pool: z.array(z.string()),
    }),
  ),
  warnings: z.object({ officialWarningsReminder: z.boolean(), hazards: z.array(z.string()) }),
  horizonNote: s,
  notes: z.array(z.string()),
  rules: z.object({
    rulesVersion: z.string(),
    tripRulesVersion: z.string(),
    slotHours: z.record(z.enum(slotIds), z.object({ from: z.number(), to: z.number() })),
    outdoorThreshold: z.number(),
    formulaNote: z.string(),
  }),
  meta: z.object({
    source: z.literal('Open-Meteo'),
    attribution: z.string(),
    fetchedAt: z.iso.datetime(),
    cached: z.boolean(),
    stale: z.boolean(),
    generatedAt: z.iso.datetime(),
  }),
  disclaimer: z.string(),
});
export const tripOverviewResponse = z.object({
  overview: z.object({ text: z.string() }),
  mode: z.enum(['ai', 'template']),
  degradedReason: s,
  grounding: z.object({
    status: z.enum(['verified', 'unverified', 'not_applicable']),
    claimsChecked: z.number(),
    ungroundedCount: z.number(),
  }),
  basis: z.object({ fetchedAt: z.iso.datetime(), stale: z.boolean(), unit: temperatureUnit }),
  generatedAt: z.iso.datetime(),
});

export type TripRequest = z.input<typeof tripBody>;
export type TripPlan = z.output<typeof tripResponse>;
export type TripOverview = z.output<typeof tripOverviewResponse>;
export type TravelWindow = z.output<typeof windowResponse>;
export type TripDay = z.output<typeof tripDay>;
export type TripSlot = z.output<typeof slot>;
export type PackingItem = z.output<typeof packingItem>;
export type TripType = (typeof tripTypeIds)[number];
export type Preference = (typeof preferenceIds)[number];
export type PackingCategory = (typeof packingCategories)[number];
