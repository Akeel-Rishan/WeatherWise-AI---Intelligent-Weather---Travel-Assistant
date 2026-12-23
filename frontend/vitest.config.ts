import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    exclude: [
      ...configDefaults.exclude,
      'e2e/a11y/**',
      'e2e/specs/**',
      'e2e/live/**',
      'e2e/media/**',
      'scripts/production-config.test.mjs',
    ],
    setupFiles: ['./vitest.setup.ts'],
  },
});
