import type { z } from 'zod';
import type { HourScore } from '../activities/activity.types.js';
import type { scoreActivityDay } from '../activities/scoring/score-day.js';
import type {
  compareBody,
  compareResponse,
  comparisonPlace,
  compareDestination,
  compareRange,
  comparisonMetrics,
  comparisonHazards,
  compareRow,
} from './compare.schemas.js';

export type CompareInput = z.output<typeof compareBody>;
export type ComparisonPlace = z.output<typeof comparisonPlace>;
export type Comparison = z.output<typeof compareResponse>;
export type Destination = z.output<typeof compareDestination>;
export type ComparisonRange = z.output<typeof compareRange>;
export type ComparisonMetrics = z.output<typeof comparisonMetrics>;
export type ComparisonHazards = z.output<typeof comparisonHazards>;
export type ComparisonRow = z.output<typeof compareRow>;
export type ScoredDay = ReturnType<typeof scoreActivityDay>;
export type DatedHour = HourScore & { date: string };
