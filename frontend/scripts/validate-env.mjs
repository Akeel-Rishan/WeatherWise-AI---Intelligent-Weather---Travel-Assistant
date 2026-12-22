import { pathToFileURL } from 'node:url';

export function publicOrigin(value) {
  if (!value || !/^https?:\/\/[^/?#]+\/?$/iu.test(value)) return undefined;
  try {
    const url = new URL(value);
    if (!url.username && !url.password) return url.origin;
  } catch {
    return undefined;
  }
}

export function validateBuildEnv(source = process.env) {
  const api = publicOrigin(source.NEXT_PUBLIC_API_URL);
  const local = !source.VERCEL && !source.VERCEL_ENV && source.WEATHERWISE_E2E_BUILD === '1';
  if (
    !api ||
    (!api.startsWith('https://') && !(local && api === 'http://localhost:4100')) ||
    ((source.VERCEL || source.VERCEL_ENV) &&
      ['localhost', '127.0.0.1', '[::1]'].includes(new URL(api).hostname))
  ) {
    throw new Error('NEXT_PUBLIC_API_URL must be an HTTPS origin for production and CI builds.');
  }
  const site = source.NEXT_PUBLIC_SITE_URL;
  if (site && !publicOrigin(site)?.startsWith('https://'))
    throw new Error('NEXT_PUBLIC_SITE_URL must be an HTTPS origin.');
  const wait = source.NEXT_PUBLIC_WARMUP_MAX_MS;
  if (wait !== undefined && (!/^\d+$/u.test(wait) || Number(wait) > 120_000))
    throw new Error('NEXT_PUBLIC_WARMUP_MAX_MS must be an integer between 0 and 120000.');
  const sha = source.VERCEL_GIT_COMMIT_SHA || source.NEXT_PUBLIC_COMMIT_SHA;
  if (sha && !/^[a-f0-9]{7,64}$/iu.test(sha))
    throw new Error('NEXT_PUBLIC_COMMIT_SHA must be a Git commit SHA.');
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href &&
  (process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.CI ||
    process.env.NODE_ENV === 'production')
) {
  try {
    validateBuildEnv();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
