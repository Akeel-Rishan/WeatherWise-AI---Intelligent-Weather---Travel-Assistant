import { describe, expect, it } from 'vitest';
import { originPolicy } from './cors.js';
import { productionConfigIssues } from './production-guards.js';
import { adminDatabaseUrl } from '../../scripts/admin-db.js';

const pattern = String.raw`^https://weatherwise-[a-z0-9-]+-example-team\.vercel\.app$`;
const valid = {
  NODE_ENV: 'production',
  TRUST_PROXY: '1',
  CORS_ORIGINS: 'https://weather.example,https://second.example/',
  DATABASE_URL: 'postgresql://db.example/weatherwise?sslmode=require',
  NOMINATIM_USER_AGENT: 'WeatherWiseAI/1.0 (contact: ops@weather.example)',
};

describe('production configuration', () => {
  it('accepts a TLS configuration and warns for optional admin and AI settings', () => {
    const result = productionConfigIssues(valid);
    expect(result.errors).toEqual([]);
    expect(result.warnings.join(' ')).toMatch(/DIRECT_URL.*GEMINI_API_KEY/u);
  });

  it('aggregates deployment errors and excludes secret values', () => {
    const result = productionConfigIssues({
      ...valid,
      CORS_ORIGINS: '*',
      DATABASE_URL: 'https://private-value@db.example',
      TRUST_PROXY: '',
      LLM_PROVIDER: 'mock',
      ENABLE_AI_DEV_ROUTES: 'true',
      NOMINATIM_USER_AGENT: 'placeholder',
      CLOCK_FIXED_ISO: '',
      E2E_CONTROL_URL: '',
      LLM_MOCK_SCRIPT: '',
      CORS_ALLOW_VERCEL_PREVIEWS: 'true',
      CORS_VERCEL_PREVIEW_PATTERN: '^.*$',
    });
    expect(result.errors).toHaveLength(10);
    expect(result.errors.join(' ')).not.toContain('private-value');
    expect(
      productionConfigIssues({ ...valid, DATABASE_URL: 'postgres://db.example/a' }).errors[0],
    ).toContain('TLS');
  });

  it('matches exact origins and opt-in project previews', () => {
    const disabled = originPolicy(valid.CORS_ORIGINS, false, pattern);
    const allowed = originPolicy(valid.CORS_ORIGINS, true, pattern);
    expect(disabled('https://weatherwise-pr-example-team.vercel.app')).toBe(false);
    expect(allowed('https://weatherwise-pr-example-team.vercel.app')).toBe(true);
    expect(allowed('https://second.example/')).toBe(true);
    for (const origin of [
      'https://other.example',
      'http://weather.example',
      'null',
      'https://weather.example/path',
      'https://weather.example\\',
      'https://weather.example@other.example',
    ])
      expect(allowed(origin)).toBe(false);
  });

  it('requires the migration override for test databases and rejects transaction poolers', () => {
    const local = 'postgres://127.0.0.1/weatherwise_test';
    expect(() => adminDatabaseUrl(local)).toThrow('--allow-test');
    expect(adminDatabaseUrl(local, true)).toBe(local);
    expect(() => adminDatabaseUrl('postgres://db-pooler.example/app?sslmode=require')).toThrow(
      'direct',
    );
  });
});
