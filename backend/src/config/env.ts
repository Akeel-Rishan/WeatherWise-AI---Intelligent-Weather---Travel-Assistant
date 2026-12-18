import { z } from 'zod';

const postgresUrl = z
  .url()
  .pipe(
    z
      .string()
      .refine(
        (value) => /^postgres(?:ql)?:\/\//.test(value) && Boolean(new URL(value).hostname),
        'Use a PostgreSQL connection URL beginning with postgresql:// or postgres://.',
      ),
  );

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
  API_SERVER_URL: z.url({ protocol: /^https?$/ }).optional(),
  DATABASE_URL: postgresUrl,
  DIRECT_URL: postgresUrl.optional(),
  OPEN_METEO_GEOCODING_URL: z
    .url({ protocol: /^https?$/ })
    .default('https://geocoding-api.open-meteo.com/v1/search'),
  NOMINATIM_URL: z.url({ protocol: /^https?$/ }).default('https://nominatim.openstreetmap.org'),
  NOMINATIM_USER_AGENT: z
    .string()
    .max(256)
    .regex(
      /^WeatherWiseAI\/[\d.]+ \(contact: (?:https:\/\/[^\s()]+|[^\s()@]+@[^\s()@]+\.[^\s()@]+)\)$/,
      'Use WeatherWiseAI/1.0 (contact: your-email-or-HTTPS-url).',
    ),
  UPSTREAM_TIMEOUT_MS: z.coerce.number().int().positive().max(60_000).default(5_000),
  GEOCODE_CACHE_TTL_MS: z.coerce.number().int().positive().default(86_400_000),
  GEOCODE_CACHE_MAX_ENTRIES: z.coerce.number().int().positive().default(1_000),
  ENABLE_NOMINATIM_FALLBACK: z.stringbool().default(true),
  LOCATION_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const issues = result.error.issues.map(({ path, message }) => `- ${path.join('.')}: ${message}`);
  throw new Error(`Invalid backend environment configuration:\n${issues.join('\n')}`);
}

export const env = result.data;
