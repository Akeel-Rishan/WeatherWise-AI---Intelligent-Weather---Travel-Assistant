import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { parseEnv } from 'node:util';
import { setTimeout as pause } from 'node:timers/promises';
import { command, git, npm, root, table } from './files.ts';

const opts = process.argv.slice(2);
const real = opts.includes('--upstream') && opts[opts.indexOf('--upstream') + 1] === 'real';
const repeats = opts.includes('--once') ? 1 : 2;
const tempParent = realpathSync(tmpdir());
const clone = mkdtempSync(resolve(tempParent, 'weatherwise-docs-'));
const processes: ChildProcess[] = [];
const rows: (number | string)[][] = [];
const isolate = resolve(clone);
const provided = process.env.DATABASE_URL_TEST;
if (provided) {
  const database = new URL(provided);
  if (
    !['127.0.0.1', 'localhost', '[::1]'].includes(database.hostname) ||
    !decodeURIComponent(database.pathname).includes('test') ||
    !['postgres:', 'postgresql:'].includes(database.protocol) ||
    database.searchParams.has('database')
  )
    throw new Error(
      'The rehearsal requires an isolated loopback DATABASE_URL_TEST with test in its database name.',
    );
}
const port = async () =>
  await new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Could not select a loopback port.'));
        return;
      }
      server.close(() => resolve(address.port));
    });
  });
const [apiPort, webPort, worldPort, dbPort] = await Promise.all([port(), port(), port(), port()]);
const project = 'weatherwise-docs-' + process.pid;
const template = parseEnv(readFileSync(resolve(root, 'backend/.env.example'), 'utf8'));
if (!template.DATABASE_URL) throw new Error('Add the local DATABASE_URL to backend/.env.example.');
const disposable = new URL(template.DATABASE_URL);
if (!['localhost', '127.0.0.1', '[::1]'].includes(disposable.hostname))
  throw new Error('The development example must use a local database.');
disposable.port = String(dbPort);
const db = provided ?? disposable.href;
const api = 'http://127.0.0.1:' + apiPort,
  web = 'http://127.0.0.1:' + webPort,
  world = 'http://127.0.0.1:' + worldPort;
const env: NodeJS.ProcessEnv = {
  ...process.env,
  PORT: String(apiPort),
  CORS_ORIGIN: web,
  DATABASE_URL: db,
  DIRECT_URL: db,
  NODE_ENV: 'development',
  COMPOSE_PROJECT_NAME: project,
  POSTGRES_PORT: String(dbPort),
  NEXT_PUBLIC_API_URL: api,
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_PUBLIC_WARMUP_MAX_MS: '8000',
  AI_ENABLED: 'false',
  LLM_PROVIDER: 'gemini',
  GEMINI_API_KEY: '',
  LLM_MODEL: '',
  WEATHERWISE_REHEARSAL_WORLD_PORT: String(worldPort),
  ...(provided ? { WEATHERWISE_SETUP_EXTERNAL_DB: '1' } : {}),
  ...(real
    ? {}
    : {
        OPEN_METEO_FORECAST_URL: world + '/v1/forecast',
        OPEN_METEO_ARCHIVE_URL: world + '/v1/archive',
        OPEN_METEO_GEOCODING_URL: world + '/v1/search',
        NOMINATIM_URL: world,
      }),
};
delete env.VERCEL;
delete env.VERCEL_ENV;
delete env.CORS_ORIGINS;
delete env.E2E_CONTROL_URL;
delete env.LLM_MOCK_SCRIPT;
delete env.CLOCK_FIXED_ISO;
delete env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
function step(name: string, action: () => unknown) {
  const before = Date.now();
  action();
  rows.push([name, Date.now() - before]);
}
function start(name: string, args: string[], cwd = clone) {
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    detached: process.platform !== 'win32',
  });
  child.stdout?.on('data', (data) => process.stdout.write(data));
  child.stderr?.on('data', (data) => process.stderr.write(data));
  child.once('error', (error) => console.error(name + ' ' + error.message));
  processes.push(child);
}
async function ready(url: string) {
  const end = Date.now() + 60_000;
  while (Date.now() < end) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (response.ok) return response;
    } catch {
      /* Wait for our child processes. */
    }
    if (processes.some((child) => child.exitCode !== null))
      throw new Error('A rehearsal process exited before health passed.');
    await pause(750);
  }
  throw new Error('Timed out checking ' + url);
}
try {
  step('Clone', () => command('git', ['clone', '--no-local', '--quiet', root, clone]));
  if (opts.includes('--staged'))
    step('Apply staged documentation snapshot', () => {
      execFileSync('git', ['apply', '--index', '-'], {
        cwd: clone,
        input: git('diff', '--cached', '--binary'),
        windowsHide: true,
      });
    });
  const quick = readFileSync(resolve(clone, 'README.md'), 'utf8').replace(/\r\n/gu, '\n');
  if (!quick.includes('```bash verify\nnpm run setup\nnpm run dev\n```'))
    throw new Error('README setup changed. Update the rehearsal.');
  for (let run = 0; run < repeats; run++) {
    const before = run ? readFileSync(resolve(clone, 'backend/.env')) : null;
    step('Setup run ' + (run + 1), () => npm(['run', 'setup'], clone, env));
    if (before && !readFileSync(resolve(clone, 'backend/.env')).equals(before))
      throw new Error('Second setup changed backend/.env.');
  }
  step('Generate Prisma client', () =>
    npm(['run', 'db:generate', '--prefix', 'backend'], clone, env),
  );
  const started = Date.now();
  if (!real) {
    start('fixture world', [
      'backend/node_modules/tsx/dist/cli.mjs',
      'scripts/docs/rehearsal-world.ts',
    ]);
    await ready(world + '/health');
  }
  start(
    'API',
    ['node_modules/tsx/dist/cli.mjs', real ? 'src/index.ts' : '../scripts/docs/rehearsal-api.ts'],
    resolve(clone, 'backend'),
  );
  start(
    'web',
    ['node_modules/next/dist/bin/next', 'dev', '-p', String(webPort), '-H', '127.0.0.1'],
    resolve(clone, 'frontend'),
  );
  await Promise.all([ready(api + '/api/health/ready'), ready(web + '/')]);
  rows.push(['Fixture, API and frontend readiness', Date.now() - started]);
  const probe = Date.now();
  for (const path of [
    '/api/health',
    '/api/locations/search?q=Colombo',
    '/api/weather/overview?lat=6.9271&lon=79.8612',
  ]) {
    const response = await ready(api + path);
    if (!((await response.json()) as { success?: boolean }).success)
      throw new Error('Mini-smoke error at ' + path);
  }
  rows.push(['Three API smoke calls', Date.now() - probe]);
  console.log(table(['Fresh clone step', 'Milliseconds'], rows));
  mkdirSync(resolve(root, 'reports'), { recursive: true });
  writeFileSync(
    resolve(root, 'reports/docs-rehearsal.json'),
    JSON.stringify({ upstream: real ? 'real' : 'fixture', stages: rows }, null, 2) + '\n',
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  for (const child of processes.reverse())
    if (child.pid && child.exitCode === null) {
      if (process.platform === 'win32') {
        try {
          execFileSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
            stdio: 'ignore',
            windowsHide: true,
          });
        } catch {
          child.kill();
        }
      } else {
        try {
          process.kill(-child.pid, 'SIGTERM');
        } catch {
          child.kill();
        }
      }
    }
  if (!provided)
    try {
      command('docker', ['compose', '-p', project, 'down', '--volumes'], clone, env);
    } catch {
      console.error('Check whether the temporary Compose project needs cleanup: ' + project);
    }
  const beneath = relative(tempParent, realpathSync(isolate));
  if (!isAbsolute(beneath) && !beneath.includes(sep) && beneath.startsWith('weatherwise-docs-')) {
    try {
      rmSync(isolate, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
    } catch {
      console.error('Close remaining rehearsal processes before removing ' + isolate);
    }
  }
}
