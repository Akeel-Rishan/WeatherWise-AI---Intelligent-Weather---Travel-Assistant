import { fileURLToPath } from 'node:url';
import { validateBuildEnv } from './scripts/validate-env.mjs';
import { securityHeaders } from './scripts/security-headers.mjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders() },
      { source: '/version.json', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
  env: {
    NEXT_PUBLIC_COMMIT_SHA:
      process.env.VERCEL_GIT_COMMIT_SHA || process.env.NEXT_PUBLIC_COMMIT_SHA || 'dev',
    NEXT_PUBLIC_BUILT_AT: new Date().toISOString(),
    NEXT_PUBLIC_DEPLOY_ENV: process.env.VERCEL_ENV || 'development',
  },
  agentRules: false,
  devIndicators: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    root: fileURLToPath(new URL('.', import.meta.url)),
    ...(process.env.NODE_ENV === 'production' && {
      resolveAlias: {
        '@/app/dev/states/state-playground':
          './src/app/dev/states/state-playground.unavailable.tsx',
      },
    }),
  },
};

export default function configure(phase) {
  if (phase === 'phase-production-build') validateBuildEnv();
  return nextConfig;
}
