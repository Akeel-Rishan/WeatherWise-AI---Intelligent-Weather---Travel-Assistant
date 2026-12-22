import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  liveOrigin,
  recordsForTag,
  responseValidator,
  smokeTable,
  type Row,
} from './live-smoke-helpers.js';

const local = process.argv.includes('local') || process.env.LIVE_TARGET === 'local';
const api = liveOrigin(
  process.env.LIVE_API_URL ?? (local ? 'http://localhost:4100' : undefined),
  local,
);
const web = liveOrigin(
  process.env.LIVE_WEB_URL ??
    (local ? 'http://localhost:' + (process.env.E2E_FRONTEND_PORT ?? '3100') : undefined),
  local,
);
const allowAi = process.env.LIVE_ALLOW_AI === '1';
const allowWrites = process.env.LIVE_ALLOW_WRITES === '1';
const maxWait = Number(process.env.LIVE_WARMUP_MAX_MS ?? 120_000);
if (!Number.isFinite(maxWait) || maxWait < 1000 || maxWait > 300_000)
  throw new Error('Set LIVE_WARMUP_MAX_MS between 1000 and 300000.');
const rows: Row[] = [];
const place = {
  name: 'Colombo',
  admin1: 'Western Province',
  country: 'Sri Lanka',
  latitude: 6.9271,
  longitude: 79.8612,
};
const coordinates = 'lat=6.9271&lon=79.8612';
const range = 'startDate=2026-12-01&endDate=2026-12-10';

async function obtain(path: string, init?: RequestInit, status = 200, timeout = 30_000) {
  const response = await fetch(api + path, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(timeout),
  });
  if (response.status !== status) {
    const id = response.headers.get('x-request-id');
    const code = await response
      .json()
      .then(
        (body: unknown) =>
          z
            .object({
              error: z.object({
                code: z
                  .string()
                  .regex(/^[A-Z_]+$/u)
                  .max(60),
              }),
            })
            .safeParse(body).data?.error.code,
      )
      .catch(() => undefined);
    throw new Error(
      'HTTP ' +
        response.status +
        ' on ' +
        new URL(path, api).pathname +
        (code ? ' · ' + code : '') +
        (id && /^[\w-]{1,72}$/u.test(id) ? ' · request ' + id : ''),
    );
  }
  return response;
}
const json = (body: unknown, method = 'POST'): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const envelopeError = z.object({
  success: z.literal(false),
  error: z.object({ code: z.string(), message: z.string() }),
  requestId: z.string(),
});
async function check(name: string, run: () => Promise<string | void>) {
  const started = performance.now();
  try {
    const result = await run();
    rows.push({
      check: name,
      result: result ?? 'Pass',
      ms: Math.round(performance.now() - started),
    });
  } catch (error) {
    process.exitCode = 1;
    rows.push({
      check: name,
      result:
        'Fail · ' +
        (error instanceof Error && !('issues' in error)
          ? error.message.split('\n')[0].slice(0, 180)
          : 'Response schema mismatch'),
      ms: Math.round(performance.now() - started),
    });
  }
}

await check('Wake-up and liveness', async () => {
  const until = Date.now() + maxWait;
  let tries = 0;
  do {
    tries++;
    const response = await obtain(
      '/api/health',
      undefined,
      200,
      Math.min(15_000, Math.max(1, until - Date.now())),
    ).catch(() => null);
    if (response?.headers.get('content-type')?.includes('application/json')) {
      const { data } = z
        .object({
          data: z.object({
            version: z.string().min(1),
            commit: z.string().min(1),
            startedAt: z.iso.datetime(),
            environment: z.string(),
            status: z.literal('ok'),
          }),
        })
        .parse(await response.json());
      if (!local && (data.environment !== 'production' || data.commit === 'unknown'))
        throw new Error('Expected a production build SHA.');
      if (
        response.headers.get('x-content-type-options') !== 'nosniff' ||
        response.headers.has('x-powered-by') ||
        (!local && !response.headers.has('strict-transport-security'))
      )
        throw new Error('Expected secure API headers.');
      return 'Pass · ' + tries + ' attempt(s) · ' + data.commit;
    }
    await response?.body?.cancel();
    if (Date.now() + 3000 < until) await pause(3000);
    else break;
  } while (Date.now() < until);
  throw new Error('API did not become reachable within the wake-up budget.');
});
if (!process.exitCode) {
  await check('Database readiness', async () => {
    const { data } = z
      .object({
        data: z.object({
          database: z.literal('up'),
          databaseTiming: z.object({ latencyMs: z.number().nonnegative() }),
        }),
      })
      .parse(await (await obtain('/api/health/ready')).json());
    return 'Pass · database ' + data.databaseTiming.latencyMs + ' ms';
  });
  await check('CORS for streaming and export', async () => {
    for (const [path, method] of [
      ['/api/ai/chat/stream', 'POST'],
      ['/api/weather/historical/export', 'GET'],
    ]) {
      const response = await obtain(
        path,
        {
          method: 'OPTIONS',
          headers: {
            Origin: web,
            'Access-Control-Request-Method': method,
            'Access-Control-Request-Headers': 'content-type',
          },
        },
        204,
      );
      if (
        response.headers.get('access-control-allow-origin') !== web ||
        response.headers.has('access-control-allow-credentials')
      )
        throw new Error('Expected an exact CORS origin with no credentials.');
    }
    const blocked = await fetch(api + '/api/health', {
      headers: { Origin: 'https://other.example' },
      signal: AbortSignal.timeout(5000),
    });
    if (blocked.headers.has('access-control-allow-origin'))
      throw new Error('Unlisted origin received CORS headers.');
    const own = await obtain('/api/health', { headers: { Origin: web } });
    if (!own.headers.get('access-control-expose-headers')?.includes('Content-Disposition'))
      throw new Error('Missing download header exposure.');
  });
  let document: unknown;
  await check('OpenAPI and Swagger UI', async () => {
    document = await (await obtain('/api/docs.json')).json();
    responseValidator(document, '/api/weather/overview');
    const ui = await obtain('/api/docs');
    if (!(await ui.text()).includes('swagger-ui')) throw new Error('Missing Swagger UI.');
  });
  await check('Colombo search and forecast', async () => {
    const search = await obtain('/api/locations/search?q=Colombo');
    const found = z
      .object({ data: z.object({ results: z.array(z.unknown()).min(1) }) })
      .parse(await search.json());
    const overview = await obtain('/api/weather/overview?' + coordinates + '&days=5&hours=24');
    const payload: unknown = await overview.json();
    if (!responseValidator(document, '/api/weather/overview')(payload))
      throw new Error('Forecast failed its deployed OpenAPI schema.');
    const parsed = z
      .object({
        data: z.object({
          current: z.object({
            temperature: z.number().min(-40).max(55),
            humidity: z.number().min(0).max(100),
          }),
          meta: z.object({ fetchedAt: z.iso.datetime() }),
        }),
      })
      .parse(payload);
    if (!local && Math.abs(Date.now() - Date.parse(parsed.data.meta.fetchedAt)) > 86_400_000)
      throw new Error('Forecast data is older than one day.');
    if (!search.headers.get('ratelimit') && !overview.headers.get('ratelimit'))
      throw new Error('Missing rate limit headers.');
    return (
      'Pass · ' +
      found.data.results.length +
      ' results · encoding ' +
      (overview.headers.get('content-encoding') ?? 'identity')
    );
  });
  await check('Ten historical days and activity catalog', async () => {
    z.object({ data: z.object({ daily: z.array(z.unknown()).length(10) }) }).parse(
      await (await obtain('/api/weather/historical?' + coordinates + '&' + range)).json(),
    );
    z.object({ data: z.object({ activities: z.array(z.unknown()).min(1) }) }).parse(
      await (await obtain('/api/activities')).json(),
    );
  });
  await check('AI status and request validation', async () => {
    z.object({
      data: z.object({
        available: z.boolean(),
        provider: z.enum(['gemini', 'disabled-by-config', 'unconfigured', 'mock']),
      }),
    }).parse(await (await obtain('/api/ai/status')).json());
    envelopeError.parse(await (await obtain('/api/unknown-smoke-route', undefined, 404)).json());
    envelopeError.parse(await (await obtain('/api/ai/chat/stream', json({}), 400)).json());
    if (!allowAi) return 'Pass · no model call';
    const response = await obtain(
      '/api/ai/chat/stream',
      json({
        message: 'Will it rain today?',
        context: { unit: 'celsius', selectedLocation: place },
      }),
      200,
      45_000,
    );
    const frames = [...(await response.text()).matchAll(/^event: (\w+)/gmu)].map(
      (match) => match[1],
    );
    if (
      !response.headers.get('content-type')?.includes('text/event-stream') ||
      frames[0] !== 'session' ||
      frames.at(-1) !== 'final'
    )
      throw new Error('Unexpected SSE event sequence.');
  });
  if (allowWrites)
    await check('Tagged history CRUD and export', async () => {
      const tag = '[smoke:' + randomUUID() + ']';
      const location = {
        ...place,
        latitude: place.latitude + (1 + Math.floor(Math.random() * 4)) / 10000,
      };
      const ids = new Set<string>();
      let cleanupFailed = false;
      try {
        const response = await obtain(
          '/api/history',
          json({
            location,
            startDate: '2026-12-01',
            endDate: '2026-12-10',
            unit: 'celsius',
            notes: tag,
          }),
          201,
        );
        const {
          data: { id },
        } = z.object({ data: z.object({ id: z.uuid() }) }).parse(await response.json());
        ids.add(id);
        await (await obtain('/api/history/' + id)).body?.cancel();
        await (
          await obtain('/api/history/' + id, json({ notes: tag + ' checked' }, 'PATCH'))
        ).body?.cancel();
        const csv = await obtain('/api/history/' + id + '/export?format=csv');
        const data = Buffer.from(await csv.arrayBuffer());
        if (
          data.subarray(0, 3).toString('hex') !== 'efbbbf' ||
          data.toString('utf8').trimEnd().split('\r\n').length !== 11
        )
          throw new Error('Unexpected CSV BOM or daily row count.');
      } finally {
        const response = await obtain(
          '/api/history?' + new URLSearchParams({ q: tag, pageSize: '50' }),
        ).catch(() => null);
        if (response) for (const id of recordsForTag(await response.json(), tag)) ids.add(id);
        let failed = false;
        for (const id of ids) {
          try {
            await (await obtain('/api/history/' + id, { method: 'DELETE' })).body?.cancel();
          } catch {
            failed = true;
          }
        }
        cleanupFailed = failed || !response;
      }
      if (cleanupFailed) throw new Error('Tagged history cleanup needs operator review for ' + tag);
    });
}
const dir = new URL('../../reports/live/', import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(
  new URL('api.json', dir),
  JSON.stringify({ api, web, local, rows }, null, 2) + '\n',
);
console.log(smokeTable(rows));
