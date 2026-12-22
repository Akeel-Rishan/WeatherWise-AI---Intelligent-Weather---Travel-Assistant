import { configuredOrigins, validPreviewPattern } from './cors.js';

export const loopback = (hostname: string) =>
  ['localhost', '127.0.0.1', '[::1]'].includes(hostname);

export function productionConfigIssues(source: NodeJS.ProcessEnv) {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (source.NODE_ENV !== 'production') return { errors, warnings };
  const list = source.CORS_ORIGINS ?? source.CORS_ORIGIN ?? '';
  if (configuredOrigins(list).some((origin) => !origin?.startsWith('https://')))
    errors.push('CORS_ORIGINS must contain exact HTTPS origins.');
  try {
    const url = new URL(source.DATABASE_URL ?? '');
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) throw new Error();
    if (
      !loopback(url.hostname) &&
      !['require', 'verify-ca', 'verify-full'].includes(url.searchParams.get('sslmode') ?? '')
    )
      errors.push('DATABASE_URL requires TLS for a remote database.');
  } catch {
    errors.push('DATABASE_URL must be a PostgreSQL URL.');
  }
  if (!source.DIRECT_URL) warnings.push('DIRECT_URL is unset. Supply it to the migration job.');
  if (/^(?:true|1|yes|on|y|enabled)$/iu.test(source.ENABLE_AI_DEV_ROUTES ?? ''))
    errors.push('ENABLE_AI_DEV_ROUTES must be off.');
  if (source.LLM_PROVIDER === 'mock') errors.push('LLM_PROVIDER must be gemini.');
  const agent = source.NOMINATIM_USER_AGENT ?? '';
  if (!agent || /example\.(?:com|org|net|invalid)\b|localhost|your-email|placeholder/iu.test(agent))
    errors.push('NOMINATIM_USER_AGENT must contain a real contact.');
  if (!source.TRUST_PROXY?.trim()) errors.push('TRUST_PROXY must be explicitly set.');
  for (const name of ['CLOCK_FIXED_ISO', 'LLM_MOCK_SCRIPT', 'E2E_CONTROL_URL']) {
    if (source[name] !== undefined) errors.push(name + ' is reserved for tests.');
  }
  if (
    /^(?:true|1|yes|on|y|enabled)$/iu.test(source.CORS_ALLOW_VERCEL_PREVIEWS ?? '') &&
    !validPreviewPattern(source.CORS_VERCEL_PREVIEW_PATTERN)
  )
    errors.push('CORS_VERCEL_PREVIEW_PATTERN must restrict previews to one project and team.');
  if (!source.GEMINI_API_KEY?.trim()) warnings.push('GEMINI_API_KEY is unset. AI uses fallback.');
  else if (!source.LLM_MODEL?.trim()) warnings.push('LLM_MODEL is unset. AI uses fallback.');
  if (Number(source.RATE_LIMIT_MAX) > 1_000 || Number(source.AI_CHAT_RATE_LIMIT_MAX) > 60)
    warnings.push('RATE_LIMIT_MAX or AI_CHAT_RATE_LIMIT_MAX is unusually high.');
  if (source.AI_GLOBAL_DAILY_MESSAGE_CAP === '0')
    warnings.push('AI_GLOBAL_DAILY_MESSAGE_CAP is disabled.');
  return { errors, warnings };
}
