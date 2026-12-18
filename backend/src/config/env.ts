import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .pipe(
      z.string().refine((value) => new URL(value).origin === value, {
        message: 'Use an HTTP or HTTPS origin without a path or trailing slash.',
      }),
    )
    .default('http://localhost:3000'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().max(2_147_483_647).default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const issues = result.error.issues.map(({ path, message }) => `- ${path.join('.')}: ${message}`);
  throw new Error(`Invalid backend environment configuration:\n${issues.join('\n')}`);
}

export const env = result.data;
