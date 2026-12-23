import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { read, table } from './files.js';

type Recipe = {
  title: string;
  status: number;
  mode: string;
  format: string;
  capture?: string;
  repeat: number;
  args: string[];
};
export function recipes(source: string): Recipe[] {
  return [...source.matchAll(/(?:^## (.+)\n\n)?^```bash curl-verify\n([^]*?)^```/gmu)].map(
    ([, title, block], i) => {
      const settings = Object.fromEntries(
        [...block.matchAll(/^# (\w+): (.*)$/gmu)].map((match) => [match[1], match[2]]),
      );
      const command = block
        .split('\n')
        .filter((line) => line.trim() && !line.startsWith('#'))
        .join(' ');
      const tokens = [...command.matchAll(/'([^']*)'|"([^"]*)"|([^\s'"]+)/gu)].map(
        (match) => match[1] ?? match[2] ?? match[3],
      );
      if (tokens.shift() !== 'curl' || tokens.length < 1)
        throw new Error('Cookbook fences must contain a curl command.');
      return {
        title: title ?? 'README example ' + (i + 1),
        status: Number(settings.expect ?? 200),
        mode: settings.mode ?? 'read',
        format: settings.format ?? 'json',
        capture: settings.capture,
        repeat: Number(settings.repeat ?? 1),
        args: tokens,
      };
    },
  );
}
export function targetOrigin(target: string, value?: string) {
  const url = new URL(
    value ??
      (target === 'e2e'
        ? 'http://localhost:4100'
        : target === 'local'
          ? 'http://localhost:4000'
          : ''),
  );
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    url.origin !== url.href.slice(0, -1) ||
    url.username ||
    url.password ||
    (target === 'live' ? url.protocol !== 'https:' : !loopback || url.protocol !== 'http:')
  )
    throw new Error('Choose an exact origin for the requested target.');
  return url.origin;
}

function runCurl(recipe: Recipe, vars: Record<string, string>) {
  const args = recipe.args.map((arg) =>
    arg.replace(/\$([A-Z][A-Z_0-9]*)/gu, (_, key: string) => {
      if (!(key in vars)) throw new Error('Missing variable ' + key);
      return vars[key];
    }),
  );
  const curl = spawnSync(
    process.platform === 'win32' ? 'curl.exe' : 'curl',
    ['--silent', '--show-error', '--max-time', '40', '--write-out', '\n%{http_code}', ...args],
    { maxBuffer: 8 * 1024 * 1024, windowsHide: true },
  );
  if (curl.error || curl.status !== 0) throw new Error('curl did not complete.');
  const offset = curl.stdout.lastIndexOf(10),
    status = Number(curl.stdout.subarray(offset + 1).toString());
  const body = curl.stdout.subarray(0, offset);
  return { status, body };
}
const lookup = (value: unknown, path: string) =>
  path
    .split('.')
    .filter(Boolean)
    .reduce<unknown>(
      (item, key) =>
        item !== null && typeof item === 'object'
          ? (item as Record<string, unknown>)[key]
          : undefined,
      value,
    );
const uuid = /^[0-9a-f-]{36}$/iu;
async function cleanup(origin: string, tag: string, ids: Set<string>) {
  const response = await fetch(
    origin + '/api/history?q=' + encodeURIComponent(tag) + '&pageSize=50',
    { signal: AbortSignal.timeout(5000) },
  );
  if (!response.ok) throw new Error('Could not confirm tagged record cleanup.');
  const result = (await response.json()) as {
    data: {
      records?: { id: string; notes: string | null }[];
      items?: { id: string; notes: string | null }[];
    };
  };
  for (const item of result.data.records ?? result.data.items ?? [])
    if (item.notes?.startsWith(tag) && uuid.test(item.id)) ids.add(item.id);
  for (const id of ids) {
    const deleted = await fetch(origin + '/api/history/' + id, {
      method: 'DELETE',
      signal: AbortSignal.timeout(5000),
    });
    if (!deleted.ok && deleted.status !== 404)
      throw new Error('Cleanup failed for the record tagged ' + tag);
  }
}
async function main() {
  const args = process.argv.slice(2);
  const target = args.includes('--target') ? args[args.indexOf('--target') + 1] : 'e2e';
  if (!['e2e', 'local', 'live'].includes(target))
    throw new Error('Use --target e2e, local or live.');
  const api = targetOrigin(
    target,
    target === 'live' ? process.env.LIVE_API_URL : process.env.COOKBOOK_API_URL,
  );
  const allowWrites = target === 'e2e' || args.includes('--allow-writes');
  const allowModel = target === 'e2e' || args.includes('--allow-ai');
  const tag = '[cookbook] ' + randomUUID();
  const vars = {
    API: api,
    TODAY:
      target === 'e2e'
        ? '2026-12-19'
        : new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Colombo',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(new Date()),
    TAG: tag,
    LATITUDE: (6.928 + Math.random() * 0.001).toFixed(4),
  } as Record<string, string>;
  const ids = new Set<string>();
  const rows: string[][] = [];
  let cleanupNeeded = false;
  try {
    for (const recipe of [
      ...recipes(read('README.md')),
      ...recipes(read('docs/api/cookbook.md')),
    ]) {
      if (
        (recipe.mode === 'write' && !allowWrites) ||
        (recipe.mode === 'model' && !allowModel) ||
        (recipe.mode === 'e2e' && target !== 'e2e')
      ) {
        rows.push([recipe.title, 'SKIP', 'Target policy']);
        continue;
      }
      if (recipe.mode === 'write') cleanupNeeded = true;
      try {
        let result = runCurl(recipe, vars);
        for (let i = 1; i < recipe.repeat && result.status !== recipe.status; i++)
          result = runCurl(recipe, vars);
        if (result.status !== recipe.status)
          throw new Error('Expected ' + recipe.status + ', received ' + result.status);
        if (recipe.format === 'csv') {
          if (!result.body.subarray(0, 3).equals(Buffer.from([239, 187, 191])))
            throw new Error('CSV UTF-8 BOM missing');
        } else if (recipe.format === 'sse') {
          if (!/^event: final\r?$/mu.test(result.body.toString()))
            throw new Error('Final SSE event missing');
        } else {
          const parsed: unknown = JSON.parse(result.body.toString());
          for (const capture of recipe.capture?.split(/;\s*/u) ?? []) {
            const [name, path] = capture.split('=');
            const found = lookup(parsed, path);
            if (name === 'CHOICE') {
              if (typeof found !== 'object' || found === null)
                throw new Error('Expected a location candidate.');
              const candidate = found as Record<string, unknown>;
              vars[name] = JSON.stringify({
                name: lookup(candidate, 'name.text'),
                admin1: lookup(candidate, 'admin1.text'),
                country: lookup(candidate, 'country.text'),
                countryCode: candidate.countryCode,
                latitude: candidate.latitude,
                longitude: candidate.longitude,
                timezone: candidate.timezone,
              });
              continue;
            }
            if (typeof found !== 'string' || !uuid.test(found))
              throw new Error('Missing ID for ' + name);
            vars[name] = found;
            if (name === 'ID') ids.add(found);
          }
        }
        rows.push([recipe.title, 'PASS', String(result.status)]);
      } catch (error) {
        rows.push([recipe.title, 'FAIL', error instanceof Error ? error.message : String(error)]);
      }
    }
  } finally {
    if (cleanupNeeded)
      try {
        await cleanup(api, tag, ids);
        rows.push(['Tagged cleanup', 'PASS', '']);
      } catch (error) {
        rows.push([
          'Tagged cleanup',
          'FAIL',
          error instanceof Error ? error.message : String(error),
        ]);
      }
  }
  console.log(table(['Recipe', 'Result', 'Detail'], rows));
  if (rows.some((row) => row[1] === 'FAIL')) process.exitCode = 1;
}
if (process.argv[1]?.endsWith('cookbook.ts'))
  await main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
