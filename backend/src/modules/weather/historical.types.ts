import type { z } from 'zod';

import type {
  historicalRecord,
  historicalResult,
  historicalStats,
  historicalValidation,
} from './historical.schemas.js';

export type HistoricalDailyRecord = z.infer<typeof historicalRecord>;
export type HistoricalStats = z.infer<typeof historicalStats>;
export type HistoricalWeatherResult = z.infer<typeof historicalResult>;
export type HistoricalQuery = z.infer<typeof historicalValidation.query>;
