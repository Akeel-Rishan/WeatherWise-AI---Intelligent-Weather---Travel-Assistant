import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
const nextConfig = {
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

export default nextConfig;
