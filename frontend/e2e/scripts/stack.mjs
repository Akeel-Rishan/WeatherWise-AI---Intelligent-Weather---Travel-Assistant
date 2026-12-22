import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../', import.meta.url);
const exe = process.execPath;
const windows = process.platform === 'win32';
const state = new URL('reports/e2e/', root);
const lock = new URL('stack-owner', state);
const stop = new URL('stack-stop', state);

if (process.argv.includes('--down')) {
  const token = await readFile(lock, 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (token) await writeFile(stop, token);
  console.log(
    token ? 'Requested shutdown of the managed E2E stack.' : 'No managed E2E stack is running.',
  );
} else {
  await mkdir(state, { recursive: true });
  const token = randomUUID();
  await writeFile(lock, token, { flag: 'wx' });
  const processes = [];
  let stopping = false;
  const control = new AbortController();
  const close = () => {
    stopping = true;
    control.abort();
  };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  function launch(args) {
    const child = spawn(exe, args, {
      cwd: fileURLToPath(root),
      stdio: 'inherit',
      detached: !windows,
      windowsHide: true,
    });
    child.on('exit', (code) => {
      if (!stopping) {
        process.exitCode = code || 1;
        close();
      }
    });
    child.on('error', (error) => {
      console.error(error.message);
      process.exitCode = 1;
      close();
    });
    return child;
  }
  try {
    processes.push(
      launch(['backend/node_modules/tsx/dist/cli.mjs', 'backend/test/fakes/world-server.ts']),
    );
    processes.push(
      launch(['backend/node_modules/tsx/dist/cli.mjs', 'backend/test/e2e/start-api.ts']),
    );
    processes.push(launch(['frontend/e2e/scripts/browser-app.mjs']));
    const urls = [
      'http://127.0.0.1:4110/health',
      'http://127.0.0.1:4100/api/health/ready',
      'http://localhost:' + (process.env.E2E_FRONTEND_PORT ?? '3100') + '/',
    ];
    const ready = new Set();
    const deadline = Date.now() + 180_000;
    while (!stopping && Date.now() < deadline && ready.size < urls.length) {
      for (const url of urls.filter((value) => !ready.has(value))) {
        try {
          const response = await fetch(url, {
            signal: AbortSignal.any([control.signal, AbortSignal.timeout(1000)]),
          });
          await response.body?.cancel();
          if (response.ok) {
            ready.add(url);
            console.log('Ready ' + url);
          }
        } catch {}
      }
      if ((await readFile(stop, 'utf8').catch(() => '')) === token) close();
      if (ready.size < urls.length && !stopping) await delay(300);
    }
    if (!stopping && ready.size < urls.length) throw new Error('E2E health checks timed out.');
    while (!stopping) {
      if ((await readFile(stop, 'utf8').catch(() => '')) === token) close();
      else await delay(300);
    }
  } finally {
    stopping = true;
    for (const child of processes.reverse()) {
      if (!child.pid || child.exitCode !== null) continue;
      if (windows)
        spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        });
      else {
        try {
          process.kill(-child.pid, 'SIGTERM');
        } catch (error) {
          if (error.code !== 'ESRCH') throw error;
        }
      }
    }
    if ((await readFile(stop, 'utf8').catch(() => '')) === token) await unlink(stop);
    await unlink(lock);
  }
}
