import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { expect, it } from 'vitest';
import { testDatabaseUrl } from './helpers/db.js';

const direct = testDatabaseUrl(process.env, true);

function runScript(script: string, args: string[], ci = 'true') {
  const child = spawnSync(
    process.execPath,
    ['node_modules/tsx/dist/cli.mjs', 'scripts/' + script + '.ts', ...args],
    {
      env: { ...process.env, CI: ci, DIRECT_URL: direct },
      encoding: 'utf8',
      timeout: 20_000,
    },
  );
  if (child.error) throw child.error;
  return { status: child.status, output: child.stdout + child.stderr };
}

it('requires a test override and reports the actual migration status without the database URL', () => {
  expect(runScript('migrate-deploy', [])).toMatchObject({
    status: 1,
    output: expect.stringContaining('Test database requires --allow-test.'),
  });
  const result = runScript('migrate-deploy', ['--allow-test']);
  expect(result.status).toBe(0);
  expect(result.output).toContain('Database schema is up to date.');
  expect(result.output).not.toContain(direct);
});

it('dry-runs by default and purges only the selected age and literal tag in CI', async () => {
  const database = new pg.Client({ connectionString: direct });
  const prefix = '[deployment%_test]';
  let ids: string[] = [];
  await database.connect();
  try {
    const { rows } = await database.query<{ id: string }>(
      `INSERT INTO saved_weather_records
        (id, location_name, latitude, longitude, start_date, end_date, unit, notes,
         weather_data, fetched_at, created_at, updated_at)
       SELECT gen_random_uuid(), 'Deployment test', 0, longitude, '2026-01-01',
         '2026-01-01', 'CELSIUS', note, '{}', now(), now() - age, now()
       FROM (VALUES (0.01, $1::text, interval '40 days'), (0.02, $1, interval '1 day'),
         (0.03, '[deploymentX_test] keep', interval '40 days')) AS records(longitude, note, age)
       RETURNING id`,
      [prefix + ' rehearsal'],
    );
    ids = rows.map((row) => row.id);
    const filter = ['purge', '--older-than-days', '30', '--tag', prefix, '--allow-test'];
    const remaining = async () => {
      const result = await database.query<{ count: number }>(
        'SELECT count(*)::integer AS count FROM saved_weather_records WHERE id = ANY($1::uuid[])',
        [ids],
      );
      return result.rows[0].count;
    };
    expect(runScript('db-maintenance', filter)).toMatchObject({
      status: 0,
      output: expect.stringContaining('Saved records matching filters: 1'),
    });
    expect(runScript('db-maintenance', [...filter, '--execute', '--yes'], 'false').status).toBe(1);
    expect(await remaining()).toBe(3);
    expect(runScript('db-maintenance', [...filter, '--execute', '--yes'])).toMatchObject({
      status: 0,
      output: expect.stringContaining('Saved records deleted: 1'),
    });
    expect(await remaining()).toBe(2);
  } finally {
    await database
      .query('DELETE FROM saved_weather_records WHERE id = ANY($1::uuid[])', [ids])
      .finally(() => database.end());
  }
});
