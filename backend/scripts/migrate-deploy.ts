import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { adminDatabaseUrl } from './admin-db.js';

try {
  const direct = adminDatabaseUrl(process.env.DIRECT_URL, process.argv.includes('--allow-test'));
  const backend = fileURLToPath(new URL('../', import.meta.url));
  for (const command of ['deploy', 'status']) {
    const result = spawnSync(
      process.execPath,
      ['node_modules/prisma/build/index.js', 'migrate', command],
      {
        cwd: backend,
        env: { ...process.env, DIRECT_URL: direct, DATABASE_URL: direct },
        encoding: 'utf8',
      },
    );
    if (result.status !== 0) {
      const code = (result.stderr + result.stdout).match(/\bP\d{4}\b/u)?.[0];
      throw new Error(
        'Prisma migrate ' + command + ' failed' + (code ? ' (' + code + ')' : '') + '.',
      );
    }
    console.log(
      command === 'deploy' ? 'Pending migrations applied.' : 'Database schema is up to date.',
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Migration failed.');
  process.exitCode = 1;
}
