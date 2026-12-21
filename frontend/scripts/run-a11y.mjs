import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const env = { ...process.env, ...(args.includes('--quick') ? { AUDIT_QUICK: '1' } : {}) };
const cli = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
const result = spawnSync(
  process.execPath,
  [cli, 'test', ...args.filter((arg) => arg !== '--quick')],
  {
    env,
    stdio: 'inherit',
  },
);
if (result.error) console.error(result.error);
process.exitCode = result.status ?? 1;
