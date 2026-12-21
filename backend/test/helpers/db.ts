import pg from 'pg';

function databaseName(connection: string) {
  try {
    const url = new URL(connection);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) return '';
    return url.searchParams.get('database') ?? decodeURIComponent(url.pathname.slice(1));
  } catch {
    return '';
  }
}

export function testDatabaseUrl(env: NodeJS.ProcessEnv, alreadyIsolated = false) {
  const target = env.DATABASE_URL_TEST;
  const name = target && databaseName(target);
  if (env.NODE_ENV === 'production' || !target || !name || !name.toLowerCase().includes('test')) {
    throw new Error(
      'Use DATABASE_URL_TEST with a disposable PostgreSQL database whose name contains test.',
    );
  }
  if (
    alreadyIsolated &&
    env.WEATHERWISE_INTEGRATION_RUN === '1' &&
    target === env.DATABASE_URL &&
    target === env.DIRECT_URL
  )
    return target;
  if (
    [env.DATABASE_URL, env.DIRECT_URL].some(
      (url) => url && (url === target || databaseName(url) === name),
    )
  ) {
    throw new Error(
      'DATABASE_URL_TEST must identify a separate database from DATABASE_URL and DIRECT_URL.',
    );
  }
  return target;
}

export async function resetDb() {
  const client = new pg.Client({ connectionString: testDatabaseUrl(process.env, true) });
  await client.connect();
  try {
    const result = await client.query<{ name: string }>('SELECT current_database() AS name');
    const expected = databaseName(testDatabaseUrl(process.env, true));
    if (result.rows[0]?.name !== expected) throw new Error('Unexpected database. Reset cancelled.');
    await client.query('TRUNCATE TABLE public.saved_weather_records RESTART IDENTITY CASCADE');
  } finally {
    await client.end();
  }
}
