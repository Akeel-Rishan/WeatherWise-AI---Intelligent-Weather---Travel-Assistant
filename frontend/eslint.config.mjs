import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import playwright from 'eslint-plugin-playwright';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    ...playwright.configs['flat/recommended'],
    files: ['e2e/specs/**/*.ts', 'e2e/fixtures/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-skipped-test': 'error',
      'playwright/no-force-option': 'error',
      'playwright/no-conditional-expect': 'error',
    },
  },
  globalIgnores(['.next/**', 'out/**', 'coverage/**', 'next-env.d.ts']),
]);
