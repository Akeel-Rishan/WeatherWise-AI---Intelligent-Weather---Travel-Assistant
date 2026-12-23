import { copyFileSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { command, json, read, root, write } from './files.js';

const args = process.argv.slice(2);
const target = args.includes('--target') ? args[args.indexOf('--target') + 1] : 'local';
if (!['local', 'live'].includes(target)) throw new Error('Use --target local or live.');
const preflight = args.includes('--preflight');
const web =
  process.env.WEATHERWISE_MEDIA_WEB ?? (target === 'live' ? process.env.LIVE_WEB_URL : undefined);
if (target === 'live' && (!web || new URL(web).protocol !== 'https:'))
  throw new Error('Set an HTTPS LIVE_WEB_URL.');
command(
  process.execPath,
  [
    'frontend/node_modules/@playwright/test/cli.js',
    'test',
    '-c',
    'frontend/e2e/media/playwright.config.ts',
    '--grep',
    preflight ? '@preflight' : '@media',
  ],
  root,
  {
    ...process.env,
    WEATHERWISE_MEDIA_TARGET: target,
    WEATHERWISE_MEDIA_WEB: web,
  },
);
if (!preflight) {
  const images = Object.keys(json<Record<string, unknown>>('docs/media/captions.json'));
  let total = 0;
  for (const image of images) {
    const from = resolve(root, 'reports/media/captures', image);
    const size = statSync(from).size;
    if (size >= 300_000 || readFileSync(from).subarray(0, 2).toString('hex') !== 'ffd8')
      throw new Error('Invalid JPEG ' + image);
    total += size;
    copyFileSync(from, resolve(root, 'docs/media', image));
  }
  const phrase =
    target === 'local'
      ? 'Current captures use deterministic synthetic weather data. The map shows the local missing-key state.'
      : 'Current captures use the hosted application and its providers.';
  const document = read('docs/media/README.md');
  write('docs/media/README.md', document.replace(/^Current captures.*$/mu, phrase));
  console.log(images.length + ' JPEGs · ' + total + ' total bytes.');
}
