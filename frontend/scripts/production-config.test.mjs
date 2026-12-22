import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateBuildEnv } from './validate-env.mjs';
import { securityHeaders } from './security-headers.mjs';

test('requires a valid HTTPS origin on Vercel and accepts isolated local E2E', () => {
  assert.throws(() => validateBuildEnv({}), /NEXT_PUBLIC_API_URL/u);
  assert.throws(
    () => validateBuildEnv({ VERCEL_ENV: 'production', NEXT_PUBLIC_API_URL: 'https://localhost' }),
    /NEXT_PUBLIC_API_URL/u,
  );
  validateBuildEnv({ NEXT_PUBLIC_API_URL: 'https://api.example.invalid/' });
  validateBuildEnv({ NEXT_PUBLIC_API_URL: 'http://localhost:4100', WEATHERWISE_E2E_BUILD: '1' });
});

test('builds report-only CSP for the configured API and map tile origin', () => {
  const map = Object.fromEntries(
    securityHeaders({
      NEXT_PUBLIC_API_URL: 'https://api.example.invalid',
      NEXT_PUBLIC_MAP_TILE_URL: 'https://tiles.example.invalid/{z}/{x}/{y}.png',
      VERCEL_ENV: 'preview',
    }).map(({ key, value }) => [key, value]),
  );
  assert.match(
    map['Content-Security-Policy-Report-Only'],
    /connect-src 'self' https:\/\/api\.example\.invalid/u,
  );
  assert.match(map['Content-Security-Policy-Report-Only'], /https:\/\/tiles\.example\.invalid/u);
  assert.equal(map['X-Robots-Tag'], 'noindex, nofollow');
  assert.equal(map['X-Frame-Options'], 'DENY');
});
