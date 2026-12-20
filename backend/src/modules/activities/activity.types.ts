import type { HourlyForecastItem } from '../weather/weather.types.js';
import type { scoringRules, suitabilityBands } from './activity-profiles.js';
import type { factorNames } from './profile.schema.js';

export type Factor = (typeof factorNames)[number];
export type Confidence = 'high' | 'medium' | 'low';
export type Band = (typeof suitabilityBands)[number]['id'] | 'insufficient_data';
export type Cap = keyof typeof scoringRules.cap;
export type HourScore = {
  time: string;
  eligible: boolean;
  ineligibleReason: string | null;
  daylight: boolean;
  score: number | null;
  confidence: Confidence;
  coverage: number;
  factors: Record<Factor, number | null>;
  capsApplied: Cap[];
  raw: HourlyForecastItem;
};
export type Reason = {
  kind: 'limiting' | 'helping' | 'info';
  factor: Factor | 'daylight' | 'hazard';
  text: string;
  value?: number;
  at?: string;
};
export type Metric = {
  feelsLikeMin: number | null;
  feelsLikeMax: number | null;
  rainChanceMax: number | null;
  rainMm: number | null;
  windMax: number | null;
  gustMax: number | null;
  uvMax: number | null;
  humidityMax: number | null;
  visibilityMin: number | null;
};
export type ActivityWindow = {
  start: string;
  end: string;
  score: number;
  confidence: Confidence;
  hours: HourScore[];
};
export const activityDisclaimer =
  'Suitability scores are planning estimates based on forecast data. They are not a safety guarantee.';
export const activityToolNote = 'Scores are planning estimates, not a safety guarantee.';
export const horizonNote = 'Forecasts become less reliable several days ahead.';
export const windowFormula = '70% average hourly score + 30% weakest hour';
