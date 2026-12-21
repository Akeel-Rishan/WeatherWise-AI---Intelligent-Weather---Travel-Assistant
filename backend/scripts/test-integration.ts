import 'dotenv/config';

import { spawnSync } from 'node:child_process';
import { testDatabaseUrl } from '../test/helpers/db.js';

const testUrl = testDatabaseUrl(process.env);
const [mode = 'integration', ...args] = process.argv.slice(2);
const projects: Record<string, readonly string[]> = {
  integration: ['integration'],
  contract: ['contract'],
  all: ['unit', 'integration', 'contract'],
  coverage: ['unit', 'integration', 'contract'],
  shuffle: ['unit', 'integration'],
  drift: [],
};
const selected = projects[mode];
if (!selected) throw new Error('Unknown backend test mode: ' + mode);

const testEnv: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: testUrl,
  DIRECT_URL: testUrl,
  WEATHERWISE_INTEGRATION_RUN: '1',
  NOMINATIM_USER_AGENT: 'WeatherWiseAI/1.0 (contact: test@example.invalid)',
  LLM_PROVIDER: 'mock',
  COVERAGE_SCOPE: 'The final run merged unit, Postgres integration and contract coverage.',
};
delete testEnv.GEMINI_API_KEY;
const prisma = './node_modules/prisma/build/index.js';
const command =
  mode === 'drift'
    ? [
        prisma,
        'migrate',
        'diff',
        '--from-config-datasource',
        '--to-schema',
        'prisma/schema.prisma',
        '--exit-code',
      ]
    : [
        './node_modules/vitest/vitest.mjs',
        'run',
        ...selected.flatMap((project) => ['--project', project]),
        ...(mode === 'coverage' ? ['--coverage'] : []),
        ...args,
      ];

for (const parameters of [
  [prisma, 'migrate', 'deploy'],
  ...(['drift', 'shuffle'].includes(mode) ? [] : [[prisma, 'generate']]),
  command,
  ...(mode === 'coverage' ? [['scripts/coverage-report.mjs', 'final']] : []),
]) {
  const child = spawnSync(process.execPath, parameters, {
    env: testEnv,
    stdio: 'inherit',
    windowsHide: true,
  });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
