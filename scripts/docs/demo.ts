import { createInterface } from 'node:readline/promises';
import { command, root, table } from './files.js';
import { targetOrigin } from './cookbook.js';

const opts = process.argv.slice(2);
const local = !opts.includes('--target') || opts[opts.indexOf('--target') + 1] !== 'live';
const detected =
  process.env.DEMO_API_URL ?? (local ? 'http://localhost:4000' : process.env.LIVE_API_URL);
const live = detected?.startsWith('https://') ?? false;
const api = targetOrigin(live ? 'live' : 'local', detected);
const web = targetOrigin(
  live ? 'live' : 'local',
  process.env.DEMO_WEB_URL ?? (live ? process.env.LIVE_WEB_URL : 'http://localhost:3000'),
);
const places = [
  ['Colombo', 6.9271, 79.8612],
  ['Ella', 6.8667, 81.0466],
  ['Nuwara Eliya', 6.9708, 80.7829],
] as const;
type RecordInfo = { id: string; notes: string | null };
const notes = [
  'Weather summary for the PRD example',
  'Ella recent archive',
  'Nuwara Eliya archive',
];
const tag = '[demo] ';
const errorStatus = class extends Error {
  constructor(
    readonly status: number,
    description: string,
  ) {
    super(description + ' · HTTP ' + status);
  }
};
async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(api + path, { ...init, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new errorStatus(response.status, path.split('?')[0]);
  return response;
}
async function data<T>(path: string, init?: RequestInit): Promise<T> {
  return ((await (await request(path, init)).json()) as { data: T }).data;
}
function post(body: unknown) {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}
async function records() {
  const result = await data<{ items: RecordInfo[] }>(
    '/api/history?q=' + encodeURIComponent('[demo]') + '&pageSize=50',
  );
  return result.items.filter((item) => item.notes?.startsWith(tag));
}
const day = (today: string, delta: number) => {
  const date = new Date(today + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
};
async function seed() {
  const current = await records();
  const query = '?lat=' + places[0][1] + '&lon=' + places[0][2];
  const forecast = await data<{ localDate: string }>('/api/travel/window' + query);
  const today = forecast.localDate;
  for (const [index, [name, latitude, longitude]] of places.entries()) {
    const matched = current.find((entry) => entry.notes === tag + notes[index]);
    if (matched) {
      console.log('Kept ' + name);
      continue;
    }
    try {
      await data(
        '/api/history',
        post({
          location: { name, latitude, longitude, admin1: null, country: 'Sri Lanka' },
          startDate: index === 0 ? '2026-12-01' : day(today, index === 1 ? -7 : -5),
          endDate: index === 0 ? '2026-12-10' : day(today, -1),
          unit: 'celsius',
          notes: tag + notes[index],
        }),
      );
      console.log('Seeded ' + name);
    } catch (error) {
      if (error instanceof errorStatus && error.status === 409)
        throw new Error(
          'An untagged record already occupies the ' + name + ' demo date range. It was preserved.',
        );
      throw error;
    }
  }
}
async function reset() {
  const found = await records();
  if (!opts.includes('--yes')) {
    if (!process.stdin.isTTY)
      throw new Error('Use --yes to confirm deletion of tagged demo records.');
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await prompt
      .question('Delete ' + found.length + ' demo records? Type RESET DEMO: ')
      .finally(() => prompt.close());
    if (answer !== 'RESET DEMO') throw new Error('Demo cleanup cancelled.');
  }
  for (const item of found)
    await request('/api/history/' + encodeURIComponent(item.id), { method: 'DELETE' });
  console.log('Removed ' + found.length + ' tagged demo records.');
}
async function check() {
  const rows: string[][] = [];
  const push = async (label: string, run: () => Promise<string>) => {
    try {
      rows.push([label, 'PASS', await run()]);
    } catch (error) {
      rows.push([label, 'FAIL', error instanceof Error ? error.message : String(error)]);
    }
  };
  const started = Date.now();
  await push('API awake', async () => {
    let last: unknown;
    while (Date.now() - started < 120_000) {
      try {
        await request('/api/health');
        return Date.now() - started + ' ms';
      } catch (error) {
        last = error;
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }
    throw last;
  });
  await push('Database ready', async () => {
    await request('/api/health/ready');
    return 'Database responds';
  });
  for (const [name, latitude, longitude] of places)
    await push(name, async () => {
      await request('/api/weather/overview?lat=' + latitude + '&lon=' + longitude);
      return 'Forecast loaded';
    });
  await push('Assistant status', async () => {
    const result = await data<{ available?: boolean; provider?: string }>('/api/ai/status');
    return result.available
      ? 'Provider ready'
      : 'Fallback or limited availability · ' + (result.provider ?? 'check model settings');
  });
  if (opts.includes('--allow-ai'))
    await push('Assistant reply', async () => {
      const result = await data<{ cards?: unknown[]; grounding?: { status?: string } }>(
        '/api/ai/chat',
        post({ message: 'What is the current weather in Colombo?' }),
      );
      if (!result.cards?.length) throw new Error('Assistant produced no grounded weather card.');
      return 'Weather card · ' + (result.grounding?.status ?? 'review Details');
    });
  await push('Tagged records and export', async () => {
    const found = await records();
    if (found.length < 3) throw new Error('Run npm run demo:seed against this target.');
    const file = await request('/api/history/' + found[0].id + '/export?format=csv');
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!bytes.subarray(0, 3).equals(Buffer.from([239, 187, 191])))
      throw new Error('CSV BOM missing.');
    return found.length + ' tagged records · CSV fetched';
  });
  await push('CORS and version agreement', async () => {
    const backend = await request('/api/health', { headers: { Origin: web } });
    const front = await fetch(web + '/version.json', { signal: AbortSignal.timeout(10_000) });
    const a = ((await backend.json()) as { data: { commit: string; version: string } }).data;
    const b = (await front.json()) as { commit: string; version: string };
    if (
      !front.ok ||
      backend.headers.get('access-control-allow-origin') !== web ||
      a.version !== b.version ||
      (live && a.commit !== b.commit)
    )
      throw new Error('Check frontend CORS, versions and deployed commit IDs.');
    return a.version + (live ? ' · ' + a.commit : ' · local build');
  });
  await push('Browser console and About', async () => {
    command(
      process.execPath,
      [
        'backend/node_modules/tsx/dist/cli.mjs',
        'scripts/docs/media.ts',
        '--preflight',
        '--target',
        live ? 'live' : 'local',
      ],
      root,
      { ...process.env, WEATHERWISE_MEDIA_WEB: web },
    );
    return 'Eight routes loaded';
  });
  console.log(table(['Check', 'Result', 'Detail'], rows));
  if (rows.some((row) => row[1] === 'FAIL')) process.exitCode = 1;
}
await (opts[0] === 'seed' ? seed() : opts[0] === 'reset' ? reset() : check()).catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
