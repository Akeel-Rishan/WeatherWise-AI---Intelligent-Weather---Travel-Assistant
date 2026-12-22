export const local = process.env.LIVE_TARGET === 'local';

function origin(value: string | undefined, fallback: string) {
  const url = new URL(value ?? (local ? fallback : ''));
  if (
    url.username ||
    url.password ||
    url.origin !== url.href.slice(0, -1) ||
    (url.protocol !== 'https:' && !(local && ['localhost', '127.0.0.1'].includes(url.hostname)))
  )
    throw new Error('Set HTTPS LIVE_API_URL and LIVE_WEB_URL, or select LIVE_TARGET=local.');
  return url.origin;
}
export const api = origin(process.env.LIVE_API_URL, 'http://localhost:4100');
export const web = origin(
  process.env.LIVE_WEB_URL,
  'http://localhost:' + (process.env.E2E_FRONTEND_PORT ?? '3100'),
);
export const warmup = Number(process.env.LIVE_WARMUP_MAX_MS ?? 120_000);
