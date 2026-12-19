import { z } from 'zod';

const locationSource = z.enum(['open-meteo', 'nominatim', 'coordinates']);
const nullableText = z.string().nullable();
const nullableNumber = z.number().nullable();

export const locationSchema = z.object({
  id: z.string(),
  name: z.string(),
  admin1: nullableText,
  admin2: nullableText,
  country: nullableText,
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: nullableText,
  elevation: nullableNumber,
  population: z.number().nonnegative().nullable(),
  displayName: z.string(),
  source: locationSource,
});

// apiFetch validates and unwraps the standard success and error envelopes.
export const locationSearchSchema = z.object({
  query: z.string(),
  results: z.array(locationSchema),
  count: z.number().int().nonnegative(),
  source: z.enum([...locationSource.options, 'none']),
  cached: z.boolean(),
  stale: z.boolean(),
});

export const locationReverseSchema = z.object({ location: locationSchema, cached: z.boolean() });

export type Location = z.infer<typeof locationSchema>;
