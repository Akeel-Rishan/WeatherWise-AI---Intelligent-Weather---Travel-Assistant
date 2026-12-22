import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline/promises';
import pg from 'pg';
import { adminDatabaseUrl } from './admin-db.js';

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      'older-than-days': { type: 'string' },
      tag: { type: 'string' },
      execute: { type: 'boolean' },
      yes: { type: 'boolean' },
      'allow-test': { type: 'boolean' },
    },
  });
  const days = values['older-than-days'] === undefined ? null : Number(values['older-than-days']);
  const tag = values.tag?.trim() ?? null;
  if (
    positionals.join(' ') !== 'purge' ||
    (days !== null && (!Number.isSafeInteger(days) || days < 1 || days > 36500)) ||
    (tag !== null && (tag.length < 3 || tag.length > 120)) ||
    (days === null && tag === null)
  )
    throw new Error('Use purge with --older-than-days 1..36500, --tag <literal prefix>, or both.');
  if (values.yes && (!values.execute || process.env.CI !== 'true'))
    throw new Error('--yes is only accepted in CI with --execute.');

  const client = new pg.Client({
    connectionString: adminDatabaseUrl(process.env.DIRECT_URL, values['allow-test']),
    connectionTimeoutMillis: 12000,
  });
  const cutoff = days === null ? null : new Date(Date.now() - days * 86400000);
  const where =
    ' WHERE ($1::timestamp IS NULL OR created_at < $1) AND ($2::text IS NULL OR starts_with(notes, $2))';
  const parameters = [cutoff, tag];
  try {
    await client.connect();
    const result = await client.query<{ count: number }>(
      'SELECT count(*)::integer AS count FROM saved_weather_records' + where,
      parameters,
    );
    console.log('Saved records matching filters: ' + result.rows[0].count);
    if (values.execute) {
      if (!values.yes) {
        if (!process.stdin.isTTY)
          throw new Error('Run in an interactive terminal to confirm the purge.');
        const prompt = createInterface({ input: process.stdin, output: process.stdout });
        const reply = await prompt
          .question('Type PURGE SAVED WEATHER to continue: ')
          .finally(() => prompt.close());
        if (reply !== 'PURGE SAVED WEATHER') throw new Error('Confirmation did not match.');
      }
      const deleted = await client.query('DELETE FROM saved_weather_records' + where, parameters);
      console.log('Saved records deleted: ' + deleted.rowCount);
    } else console.log('Dry run.');
  } finally {
    await client.end();
  }
} catch (error) {
  const message =
    error instanceof Error && !('code' in error) ? error.message : 'Database maintenance failed.';
  console.error(message);
  process.exitCode = 1;
}
