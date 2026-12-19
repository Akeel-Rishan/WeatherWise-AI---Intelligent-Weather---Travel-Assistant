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
export const savedRecordSummarySchema = historicalRangeSchema.extend({
  id: z.uuid(),
  location: savedLocationSchema.extend({ timezone: z.string().nullable() }),
  unit: historicalUnitSchema,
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
export const savedRecordDetailSchema = savedRecordSummarySchema.extend({
  units: historicalUnitsSchema,
  daily: z.array(historicalDailySchema),
});
export const savedRecordsPageSchema = z.object({
  items: z.array(savedRecordSummarySchema),
  pagination: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalItems: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
    hasNext: z.boolean(),
    hasPrev: z.boolean(),
  }),
});
export const savedRecordIdSchema = savedRecordSummarySchema.shape.id;
export const deletedRecordSchema = z.object({ id: savedRecordIdSchema, deleted: z.literal(true) });
export const duplicateRecordSchema = z.object({ existingId: savedRecordIdSchema });
export type SavedRecordSummary = z.infer<typeof savedRecordSummarySchema>;
export type SavedRecordsPage = z.infer<typeof savedRecordsPageSchema>;
export type SavedRecordDetail = z.infer<typeof savedRecordDetailSchema>;
export type CreateSavedRecord = Omit<z.infer<typeof historicalRangeSchema>, 'days'> & {
  location: z.infer<typeof savedLocationSchema>;
  unit: z.infer<typeof historicalUnitSchema>;
  notes?: string | null;
};
export type UpdateSavedRecord = Partial<CreateSavedRecord>;
