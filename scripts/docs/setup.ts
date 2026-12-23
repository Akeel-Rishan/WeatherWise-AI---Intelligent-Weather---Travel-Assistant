import { copyFileSync, constants, existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { npm, root } from './files.ts';

const backend = resolve(root, 'backend');
const pairs = [
  ['.env.example', '.env'],
  ['backend/.env.example', 'backend/.env'],
  ['frontend/.env.example', 'frontend/.env'],
];
const local = (host: string) => ['localhost', '127.0.0.1', '[::1]'].includes(host);
const readEnv = (path: string) =>
  existsSync(resolve(root, path)) ? parseEnv(readFileSync(resolve(root, path), 'utf8')) : {};
const cli = process.env.npm_execpath;

export function checkVersions() {
  const major = readFileSync(resolve(root, '.nvmrc'), 'utf8').trim().replace(/^v/u, '');
  if (process.versions.node.split('.')[0] !== major)
    throw new Error('Install Node ' + major + ' from .nvmrc, then reopen your terminal.');
  if (!cli) throw new Error('Run setup or doctor through npm.');
  const version = execFileSync(process.execPath, [cli, '--version'], { encoding: 'utf8' }).trim();
  if (!(Number(version.split('.')[0]) >= 10 && Number(version.split('.')[0]) < 12))
    throw new Error('Use npm 10 or 11, as specified by the repository engines.');
  console.log('PASS Node ' + process.versions.node + ' / npm ' + version);
}
function composeAvailable() {
  return (
    spawnSync('docker', ['compose', 'version'], { stdio: 'ignore', windowsHide: true }).status ===
      0 &&
    spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], {
      stdio: 'ignore',
      windowsHide: true,
    }).status === 0
  );
}
async function portAvailable(port: number) {
  const server = createServer();
  return await new Promise<boolean>((resolve) => {
    server.once('error', () => resolve(false));
    server.listen(port, () => server.close(() => resolve(true)));
  });
}
async function doctor() {
  let problems = 0;
  for (const [, path] of pairs)
    if (!existsSync(resolve(root, path))) {
      console.log('FAIL ' + path + ' missing. Run npm run setup.');
      problems++;
    }
  const env = readEnv('backend/.env');
  const db = process.env.DATABASE_URL || env.DATABASE_URL;
  console.log(
    composeAvailable()
      ? 'PASS Docker Compose is reachable.'
      : 'WARN Docker Compose unavailable. A hosted PostgreSQL connection is also supported.',
  );
  if (db && local(new URL(db).hostname)) {
    try {
      const require = createRequire(resolve(backend, 'package.json'));
      const { Client } =
        require('pg') as typeof import('../../backend/node_modules/@types/pg/index.d.ts');
      const client = new Client({ connectionString: db, connectionTimeoutMillis: 2500 });
      try {
        await client.connect();
        await client.query('SELECT 1');
        const direct = process.env.DIRECT_URL || env.DIRECT_URL || db;
        if (local(new URL(direct).hostname)) {
          npm(['run', 'db:status', '--prefix', 'backend'], root, {
            ...process.env,
            ...env,
            DATABASE_URL: db,
            DIRECT_URL: direct,
          });
          console.log('PASS PostgreSQL responds and migrations are current.');
        } else
          console.log('WARN PostgreSQL responds. Doctor skipped the hosted migration endpoint.');
      } finally {
        await client.end();
      }
    } catch {
      problems++;
      console.log(
        'FAIL Local PostgreSQL or migration status. Run npm run db:up and npm run setup.',
      );
    }
  } else if (db) console.log('WARN Hosted PostgreSQL connectivity is skipped by doctor.');
  else {
    problems++;
    console.log('FAIL Configure DATABASE_URL in backend/.env.');
  }
  for (const [label, port] of [
    ['Frontend', Number(process.env.FRONTEND_PORT || 3000)],
    ['API', Number(process.env.PORT || env.PORT || 4000)],
  ] as const)
    console.log(
      ((await portAvailable(port)) ? 'PASS ' : 'WARN ') +
        label +
        ' port ' +
        port +
        ' checked. An occupied port can mean the app is already running.',
    );
  const key = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
  console.log(
    !key
      ? 'WARN Gemini is unset. The assistant uses data-based fallback.'
      : /^AIza[\w-]{35}$/u.test(key)
        ? 'PASS Gemini key shape.'
        : 'WARN Check the configured Gemini key in backend/.env.',
  );
  if (problems) process.exitCode = 1;
}
async function main() {
  checkVersions();
  if (process.argv.includes('--doctor')) return doctor();
  for (const [source, target] of pairs) {
    try {
      copyFileSync(resolve(root, source), resolve(root, target), constants.COPYFILE_EXCL);
      console.log('Created ' + target);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      console.log('Kept ' + target);
    }
  }
  npm(['run', 'install:all']);
  const env = readEnv('backend/.env');
  const connection = new URL(process.env.DATABASE_URL || env.DATABASE_URL || '');
  if (!['postgresql:', 'postgres:'].includes(connection.protocol))
    throw new Error('Use a PostgreSQL URL in backend/.env.');
  if (local(connection.hostname) && !process.env.WEATHERWISE_SETUP_EXTERNAL_DB) {
    if (composeAvailable()) npm(['run', 'db:up']);
    else
      console.log(
        'Docker is unavailable. Using the configured local PostgreSQL connection if it is already running.',
      );
  }
  try {
    npm(['run', 'db:deploy', '--prefix', 'backend']);
  } catch {
    throw new Error(
      'Could not apply migrations. Start Docker Compose or set working PostgreSQL URLs in backend/.env, then run setup again.',
    );
  }
  console.log(
    'Start with npm run dev. Web: http://localhost:3000. API: http://localhost:' +
      (env.PORT || 4000) +
      '/api/health.',
  );
}
await main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Setup failed.');
  process.exitCode = 1;
});
