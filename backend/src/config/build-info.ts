import { readFileSync } from 'node:fs';
import { env } from './env.js';

const manifest: { version: string } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
);
const sha = process.env.GIT_COMMIT || process.env.RENDER_GIT_COMMIT;
export const buildInfo = {
  version: manifest.version,
  commit: sha && /^[a-f0-9]{7,64}$/iu.test(sha) ? sha : 'unknown',
  startedAt: new Date(performance.timeOrigin).toISOString(),
  environment: env.NODE_ENV,
};
