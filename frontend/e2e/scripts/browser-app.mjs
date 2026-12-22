import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../../', import.meta.url));
const env = {
  ...process.env,
  NODE_ENV: 'production',
  WEATHERWISE_E2E_BUILD: '1',
  NEXT_PUBLIC_WARMUP_MAX_MS: '8000',
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_PUBLIC_API_URL: 'http://localhost:4100',
  NEXT_PUBLIC_MAP_TILE_URL: 'http://localhost:4110/tiles/{z}/{x}/{y}.png',
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: '',
};
const run = (file, args) =>
  spawnSync(process.execPath, [file, ...args], { cwd, env, stdio: 'inherit' });
if (process.env.E2E_REUSE_BUILD !== '1') {
  const about = run('scripts/check-about.mjs', ['--prebuild']);
  if (about.status !== 0) process.exit(about.status ?? 1);
  const build = run('node_modules/next/dist/bin/next', ['build']);
  if (build.status !== 0) process.exit(build.status ?? 1);
}
const server = spawn(
  process.execPath,
  [
    'node_modules/next/dist/bin/next',
    'start',
    '-p',
    process.env.E2E_FRONTEND_PORT ?? '3100',
    '-H',
    '127.0.0.1',
  ],
  { cwd, env, stdio: 'inherit' },
);
server.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    server.kill();
  });
