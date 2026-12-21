import { createServer, type ServerResponse } from 'node:http';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';

import forecast from '../../src/modules/weather/fixtures/colombo.json' with { type: 'json' };
import archive from '../../src/modules/weather/fixtures/colombo-archive.json' with { type: 'json' };
import recent from '../../src/modules/weather/fixtures/colombo-recent.json' with { type: 'json' };
import partial from '../../src/modules/weather/fixtures/colombo-partial.json' with { type: 'json' };
import geocode from '../../src/modules/locations/fixtures/open-meteo-london.json' with { type: 'json' };
import reverse from '../../src/modules/locations/fixtures/nominatim-kandy.json' with { type: 'json' };

export const payloads = { forecast, archive, recent, partial, geocode, reverse };

type Behavior =
  | { kind: 'ok' | 'hang' | 'malformed' | 'empty' | 'upstreamError' | 'partial' }
  | { kind: 'delay'; ms: number }
  | { kind: 'status'; code: number; body?: unknown; headers?: Record<string, string> }
  | { kind: 'sequence'; items: Behavior[] };

export async function fakeUpstream() {
  const requests: { path: string; query: URLSearchParams; at: number }[] = [];
  const scenarios = new Map<string, Behavior>();
  const controllers = new Set<AbortController>();

  async function respond(url: URL, res: ServerResponse, signal: AbortSignal) {
    const selected = scenarios.get(url.pathname);
    const behavior = selected?.kind === 'sequence' ? selected.items.shift() : selected;
    if (behavior?.kind === 'hang') return;
    if (behavior?.kind === 'delay') await sleep(behavior.ms, undefined, { signal });
    if (behavior?.kind === 'status') {
      res.writeHead(behavior.code, { 'content-type': 'application/json', ...behavior.headers });
      res.end(JSON.stringify(behavior.body ?? { error: true, reason: 'Fixture unavailable' }));
      return;
    }
    if (behavior?.kind === 'malformed') {
      res.end('{');
      return;
    }
    if (behavior?.kind === 'empty') {
      res.end();
      return;
    }
    const normal =
      url.pathname === '/v1/archive'
        ? archive
        : url.pathname === '/v1/forecast'
          ? url.searchParams.has('past_days')
            ? recent
            : forecast
          : url.pathname === '/v1/search'
            ? geocode
            : url.pathname === '/search'
              ? [reverse]
              : url.pathname === '/reverse'
                ? reverse
                : undefined;
    res.writeHead(normal ? 200 : 404, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify(
        behavior?.kind === 'upstreamError'
          ? { error: true, reason: 'Fixture unavailable' }
          : behavior?.kind === 'partial'
            ? partial
            : (normal ?? {}),
      ),
    );
  }

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    requests.push({ path: url.pathname, query: url.searchParams, at: performance.now() });
    const controller = new AbortController();
    controllers.add(controller);
    response.once('close', () => {
      controller.abort();
      controllers.delete(controller);
    });
    void respond(url, response, controller.signal).catch(() => {
      if (!controller.signal.aborted) response.destroy();
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a loopback address.');
  return {
    origin: 'http://127.0.0.1:' + address.port,
    requests,
    count: (path: string) => requests.filter((request) => request.path === path).length,
    setScenario(path: string, behavior: Behavior) {
      scenarios.set(path, structuredClone(behavior));
    },
    reset() {
      requests.length = 0;
      scenarios.clear();
    },
    async close() {
      for (const controller of controllers) controller.abort();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      });
    },
  };
}
