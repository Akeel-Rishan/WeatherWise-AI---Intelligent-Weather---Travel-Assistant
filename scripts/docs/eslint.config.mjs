import js from '../../backend/node_modules/@eslint/js/src/index.js';
import { defineConfig } from '../../backend/node_modules/eslint/lib/config-api.js';
import tseslint from '../../backend/node_modules/typescript-eslint/dist/index.js';

export default defineConfig({
  files: ['scripts/docs/**/*.ts'],
  extends: [js.configs.recommended, tseslint.configs.recommended],
});
