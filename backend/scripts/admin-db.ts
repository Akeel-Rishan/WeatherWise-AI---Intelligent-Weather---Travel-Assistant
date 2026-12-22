import { loopback } from '../src/config/production-guards.js';

export function adminDatabaseUrl(value: string | undefined, allowTest = false) {
  let url: URL;
  try {
    url = new URL(value ?? '');
  } catch {
    throw new Error('Set DIRECT_URL to the administrative PostgreSQL connection.');
  }
  const name = decodeURIComponent(url.pathname.slice(1));
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    !name ||
    url.searchParams.has('database') ||
    url.hostname.includes('-pooler') ||
    url.port === '6543'
  )
    throw new Error(
      'DIRECT_URL must identify a database over a direct or session-mode connection.',
    );
  if (!allowTest && /test/iu.test(name)) throw new Error('Test database requires --allow-test.');
  if (
    !loopback(url.hostname) &&
    !['require', 'verify-ca', 'verify-full'].includes(url.searchParams.get('sslmode') ?? '')
  )
    throw new Error('DIRECT_URL requires TLS for a remote database.');
  return url.toString();
}
