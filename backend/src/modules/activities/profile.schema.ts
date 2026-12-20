import { z } from 'zod';

export const factorNames = ['rain', 'temperature', 'wind', 'uv', 'humidity', 'visibility'] as const;
const number = z.number().finite();
export const curveSchema = z
  .array(z.tuple([number, number.min(0).max(100)]))
  .min(2)
  .refine(
    (points) => points.every(([x], i) => !i || x > points[i - 1][0]),
    'Curve x values must be strictly increasing',
  );
export const hoursSchema = z
  .object({ from: number.int().min(0).max(24), to: number.int().min(0).max(24) })
  .refine(({ from, to }) => from < to, 'Activity hours must be in ascending order');
export const profileSchema = z.object({
  label: z.string().min(1),
  iconKey: z.string().min(1),
  description: z.string().min(1),
  synonyms: z.array(z.string().min(1)),
  hours: hoursSchema,
  daylight: z.enum(['required', 'preferred', 'not_needed']),
  darkPenalty: number.min(0).max(100),
  defaultDurationHours: number.int().min(1).max(6),
  temperature: z
    .tuple([number, number, number, number])
    .refine(
      ([a, b, c, d]) => a < b && b < c && c < d,
      'Temperature bounds must be strictly ascending',
    ),
  weights: z
    .record(z.enum(factorNames), number.min(0))
    .refine(
      (weights) => Math.abs(Object.values(weights).reduce((a, b) => a + b, 0) - 1) <= 1e-6,
      'Factor weights must sum to one',
    ),
  gustCapKmh: number.positive(),
  overrides: z
    .object({
      rainChance: curveSchema.optional(),
      rainMm: curveSchema.optional(),
      wind: curveSchema.optional(),
      uv: curveSchema.optional(),
    })
    .optional(),
});
export type ActivityProfile = z.infer<typeof profileSchema>;
export type Curve = z.infer<typeof curveSchema>;
export function validateProfile(value: unknown, id: string): ActivityProfile {
  const profile = profileSchema.safeParse(value);
  if (!profile.success)
    throw new Error('Invalid activity profile ' + id + '\n' + z.prettifyError(profile.error));
  return profile.data;
}
