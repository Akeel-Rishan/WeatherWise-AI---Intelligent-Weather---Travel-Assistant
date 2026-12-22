import { z } from 'zod';
import { productionConfigIssues } from './production-guards.js';

const production = process.env.NODE_ENV === 'production';
const deployment = productionConfigIssues(process.env);
if (deployment.errors.length)
  throw new Error(
    'Invalid production configuration:\n' +
      deployment.errors.map((error) => '- ' + error).join('\n'),
  );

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
  TRUST_PROXY: z.coerce
    .number()
    .int()
    .min(0)
    .max(5)
    .default(production ? 1 : 0),
  CORS_ORIGINS: z.string().optional(),
  CORS_ALLOW_VERCEL_PREVIEWS: z.stringbool().default(false),
  CORS_VERCEL_PREVIEW_PATTERN: z.string().optional(),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  READINESS_DB_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .max(30_000)
    .default(production ? 5_000 : 1_000),
  AI_ENABLED: z.stringbool().default(true),
  AI_GLOBAL_DAILY_MESSAGE_CAP: z.coerce.number().int().nonnegative().default(2000),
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
  DATABASE_URL_TEST: postgresUrl.optional(),
  MAX_SAVED_RECORDS: z.coerce.number().int().positive().default(500),
  MAX_EXPORT_RECORDS: z.coerce.number().int().positive().default(500),
  EXPORT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  HISTORY_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  HISTORY_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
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
  GEOCODE_CACHE_MAX_ENTRIES: z.coerce
    .number()
    .int()
    .positive()
    .default(production ? 500 : 1_000),
  ENABLE_NOMINATIM_FALLBACK: z.stringbool().default(true),
  LOCATION_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  OPEN_METEO_FORECAST_URL: z
    .url({ protocol: /^https?$/ })
    .default('https://api.open-meteo.com/v1/forecast'),
  WEATHER_CACHE_TTL_MS: z.coerce.number().int().positive().default(600_000),
  WEATHER_STALE_MAX_MS: z.coerce.number().int().nonnegative().default(21_600_000),
  WEATHER_CACHE_MAX_ENTRIES: z.coerce
    .number()
    .int()
    .positive()
    .default(production ? 200 : 500),
  WEATHER_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  OPEN_METEO_ARCHIVE_URL: z
    .url({ protocol: /^https?$/ })
    .default('https://archive-api.open-meteo.com/v1/archive'),
  HISTORICAL_MAX_RANGE_DAYS: z.coerce.number().int().positive().default(366),
  HISTORICAL_MIN_DATE: z.iso.date().default('1940-01-01'),
  HISTORICAL_ARCHIVE_LAG_DAYS: z.coerce.number().int().min(1).max(92).default(7),
  HISTORICAL_CACHE_TTL_MS: z.coerce.number().int().positive().default(2_592_000_000),
  HISTORICAL_RECENT_CACHE_TTL_MS: z.coerce.number().int().positive().default(3_600_000),
  HISTORICAL_STALE_MAX_MS: z.coerce.number().int().nonnegative().default(2_592_000_000),
  HISTORICAL_CACHE_MAX_ENTRIES: z.coerce
    .number()
    .int()
    .positive()
    .default(production ? 75 : 200),
  HISTORICAL_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  RAINY_DAY_THRESHOLD_MM: z.coerce.number().nonnegative().default(1),
  LLM_PROVIDER: z.enum(['gemini', 'mock']).default('gemini'),
  GEMINI_API_KEY: z.string().trim().optional(),
  LLM_MODEL: z
    .string()
    .trim()
    .regex(/^(?:[\w.-]+)?$/, 'Use a Gemini model identifier.')
    .optional(),
  LLM_TIMEOUT_MS: z.coerce.number().int().min(1).max(120_000).default(20_000),
  LLM_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(1024),
  LLM_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.3),
  LLM_MAX_RETRIES: z.coerce.number().int().min(0).max(1).default(1),
  LLM_DEBUG_LOG: z.stringbool().default(false),
  AI_MAX_TOOL_CALLS_PER_REQUEST: z.coerce.number().int().positive().default(6),
  AI_TOOL_TIMEOUT_MS: z.coerce.number().int().min(1).max(120_000).default(10_000),
  AI_TOOL_OUTPUT_MAX_BYTES: z.coerce.number().int().positive().default(8000),
  AI_PREFERRED_COUNTRY_CODE: z
    .string()
    .trim()
    .regex(/^(?:[A-Za-z]{2})?$/)
    .transform((value) => value.toUpperCase() || undefined)
    .optional(),
  ENABLE_AI_DEV_ROUTES: z.stringbool().default(false),
  AI_CHAT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AI_DAILY_MESSAGE_CAP: z.coerce.number().int().nonnegative().default(200),
  AI_MAX_CONCURRENT_LLM: z.coerce.number().int().positive().default(4),
  AI_SESSION_TTL_MS: z.coerce.number().int().positive().default(1_800_000),
  AI_MAX_SESSIONS: z.coerce
    .number()
    .int()
    .positive()
    .default(production ? 150 : 500),
  AI_MAX_TURNS_PER_SESSION: z.coerce.number().int().positive().default(30),
  AI_HISTORY_TURNS: z.coerce.number().int().nonnegative().default(6),
  AI_MAX_USER_MESSAGE_CHARS: z.coerce.number().int().positive().default(1000),
  AI_CHAT_TIMEOUT_MS: z.coerce.number().int().min(1).max(120_000).default(25_000),
  AI_SUMMARY_ENABLED: z.stringbool().default(true),
  AI_SUMMARY_CACHE_TTL_MS: z.coerce.number().int().positive().default(1_800_000),
  AI_SUMMARY_TEMPLATE_TTL_MS: z.coerce.number().int().positive().default(300_000),
  AI_SUMMARY_TIMEOUT_MS: z.coerce.number().int().min(1).max(120_000).default(7_000),
  AI_SUMMARY_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(220),
  AI_SUMMARY_MAX_GENERATIONS_PER_HOUR: z.coerce.number().int().nonnegative().default(200),
  AI_SUMMARY_MAX_CONCURRENT: z.coerce.number().int().positive().default(2),
  SUMMARY_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  ACTIVITY_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  COMPARE_MAX_DESTINATIONS: z.coerce.number().int().min(2).max(5).default(5),
  COMPARE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  COMPARE_UPSTREAM_CONCURRENCY: z.coerce.number().int().min(1).max(5).default(3),
  COMPARE_TIE_MARGIN: z.coerce.number().int().min(1).max(100).default(3),
  COMPARE_CLEAR_MARGIN: z.coerce.number().int().min(1).max(100).default(8),
  TRIP_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  TRIP_MAX_DAYS: z.coerce.number().int().min(1).max(7).default(7),
  TRIP_MAX_ACTIVITIES: z.coerce.number().int().min(0).max(4).default(4),
  AI_TRIP_OVERVIEW_ENABLED: z.stringbool().default(true),
  AI_TRIP_OVERVIEW_CACHE_TTL_MS: z.coerce.number().int().positive().default(1800000),
  AI_TRIP_OVERVIEW_TEMPLATE_TTL_MS: z.coerce.number().int().positive().default(300000),
  AI_TRIP_OVERVIEW_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  AI_TRIP_OVERVIEW_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(300),
  AI_TRIP_OVERVIEW_MAX_GENERATIONS_PER_HOUR: z.coerce.number().int().nonnegative().default(100),
  AI_MAX_ITERATIONS: z.coerce.number().int().positive().default(5),
  AI_GROUNDING_ENABLED: z.stringbool().default(true),
  AI_FALLBACK_ENABLED: z.stringbool().default(true),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const issues = result.error.issues.map(({ path, message }) => `- ${path.join('.')}: ${message}`);
  throw new Error(`Invalid backend environment configuration:\n${issues.join('\n')}`);
}

export const env = {
  ...result.data,
  ENABLE_AI_DEV_ROUTES: result.data.NODE_ENV !== 'production' && result.data.ENABLE_AI_DEV_ROUTES,
};
export const productionWarnings = deployment.warnings;
