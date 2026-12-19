import { z } from 'zod';

import {
  historicalDailySchema,
  historicalRangeSchema,
  historicalStatsSchema,
  historicalUnitSchema,
  historicalUnitsSchema,
} from './historical';

const savedLocationSchema = z.object({
  name: z.string(),
  admin1: z.string().nullable(),
  country: z.string().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export const savedRecordDetailSchema = historicalRangeSchema.extend({
  id: z.uuid(),
  location: savedLocationSchema.extend({ timezone: z.string().nullable() }),
  unit: historicalUnitSchema,
  units: historicalUnitsSchema,
  daily: z.array(historicalDailySchema),
  stats: historicalStatsSchema.nullable(),
  notes: z.string().nullable(),
  summary: z.string().nullable(),
  containsProvisionalData: z.boolean(),
  dataSource: z.string(),
  fetchedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  integrity: z.enum(['ok', 'degraded']),
});
export type SavedRecordDetail = z.infer<typeof savedRecordDetailSchema>;
export type CreateSavedRecord = Omit<z.infer<typeof historicalRangeSchema>, 'days'> & {
  location: z.infer<typeof savedLocationSchema>;
  unit: z.infer<typeof historicalUnitSchema>;
  notes?: string | null;
};
