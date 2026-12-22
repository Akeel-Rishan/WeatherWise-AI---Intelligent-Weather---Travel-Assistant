import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import vitest from '@vitest/eslint-plugin';

export default defineConfig([
  globalIgnores(['dist/**', 'coverage/**', 'src/generated/**', '.stryker-tmp/**']),
  {
    files: ['src/**/*.ts', 'scripts/**/*.ts', 'test/**/*.ts', 'evals/**/*.ts', '*.config.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
  },
  {
    files: ['**/*.test.ts', 'test/perf/**/*.perf.ts'],
    plugins: { vitest },
    rules: {
      ...vitest.configs.recommended.rules,
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      'vitest/no-identical-title': 'error',
      'vitest/valid-title': 'error',
      'vitest/no-commented-out-tests': 'error',
      'vitest/expect-expect': [
        'error',
        {
          assertFunctionNames: [
            'expect',
            'expectGolden',
            'expectResponse',
            'fc.assert',
            '**.expect',
          ],
        },
      ],
      'vitest/valid-expect': ['error', { maxArgs: 2 }],
    },
  },
]);
