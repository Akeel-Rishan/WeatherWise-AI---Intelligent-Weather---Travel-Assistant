import { createServer, type ServerResponse } from 'node:http';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';

import forecast from '../../src/modules/weather/fixtures/colombo.json' with { type: 'json' };
import archive from '../../src/modules/weather/fixtures/colombo-archive.json' with { type: 'json' };
import recent from '../../src/modules/weather/fixtures/colombo-recent.json' with { type: 'json' };
import partial from '../../src/modules/weather/fixtures/colombo-partial.json' with { type: 'json' };
import geocode from '../../src/modules/locations/fixtures/open-meteo-london.json' with { type: 'json' };
import reverse from '../../src/modules/locations/fixtures/nominatim-kandy.json' with { type: 'json' };
import { resolveWorld } from './world/forecast.js';
import { coordinatePlace, type PlaceKey } from './world/places.js';
import { neutralTile } from './world/tile.js';

export const payloads = { forecast, archive, recent, partial, geocode, reverse };

export type Behavior =
  | {
      kind:
        | 'ok'
        | 'hang'
        | 'malformed'
        | 'empty'
        | 'upstreamError'
        | 'partial'
        | 'nullArrays'
        | 'truncateArrays';
    }
  | { kind: 'delay'; ms: number }
  | { kind: 'status'; code: number; body?: unknown; headers?: Record<string, string> }
  | { kind: 'sequence'; items: Behavior[] };

export async function fakeUpstream({ port = 0, world = false } = {}) {
  const requests: { path: string; query: URLSearchParams; at: number }[] = [];
  const scenarios = new Map<string, Behavior>();
  const controllers = new Set<AbortController>();
  function reset() {
    requests.length = 0;
    scenarios.clear();
    if (world) {
      scenarios.set('/v1/forecast:downtown', { kind: 'status', code: 503 });
      scenarios.set('/v1/forecast:slowville', { kind: 'delay', ms: 2500 });
      scenarios.set('/v1/forecast:flakyville', {
        kind: 'sequence',
        items: [
          { kind: 'status', code: 503 },
          { kind: 'status', code: 503 },
        ],
      });
    }
  }
  reset();

  async function respond(url: URL, res: ServerResponse, signal: AbortSignal) {
    const lat = Number(url.searchParams.get('latitude') ?? url.searchParams.get('lat'));
    const lon = Number(url.searchParams.get('longitude') ?? url.searchParams.get('lon'));
    const place = world ? coordinatePlace(lat, lon)?.[0] : undefined;
    const selected =
      scenarios.get(`${url.pathname}:${lat.toFixed(2)},${lon.toFixed(2)}`) ??
      (place ? scenarios.get(`${url.pathname}:${place}`) : undefined) ??
      scenarios.get(url.pathname);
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
    if (world && url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ready: true, world: 'weatherwise' }));
      return;
    }
    if (world && /^\/tiles\/\d+\/\d+\/\d+\.png$/.test(url.pathname)) {
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=3600' });
      res.end(neutralTile);
      return;
    }
    const normal = world
      ? resolveWorld(url)
      : url.pathname === '/v1/archive'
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
    const payload =
      normal && 'hourly' in normal && behavior?.kind === 'nullArrays'
        ? {
            ...normal,
            hourly: {
              ...normal.hourly,
              precipitation_probability: normal.hourly.time.map(() => null),
              uv_index: normal.hourly.time.map(() => null),
              visibility: normal.hourly.time.map(() => null),
            },
          }
        : normal && 'hourly' in normal && behavior?.kind === 'truncateArrays'
          ? {
              ...normal,
              hourly: {
                ...normal.hourly,
                temperature_2m: normal.hourly.temperature_2m.slice(0, 1),
              },
            }
          : normal;
    res.writeHead(normal ? 200 : 404, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify(
        behavior?.kind === 'upstreamError'
          ? { error: true, reason: 'Fixture unavailable' }
          : behavior?.kind === 'partial'
            ? partial
            : (payload ?? {}),
      ),
    );
  }

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    requests.push({ path: url.pathname, query: url.searchParams, at: performance.now() });
    if (requests.length > 5000) requests.shift();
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
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a loopback address.');
  return {
    origin: 'http://127.0.0.1:' + address.port,
    requests,
    count: (path: string) => requests.filter((request) => request.path === path).length,
    setScenario(path: string, behavior: Behavior, scope?: PlaceKey | { lat: number; lon: number }) {
      const key =
        typeof scope === 'string'
          ? scope
          : scope && `${scope.lat.toFixed(2)},${scope.lon.toFixed(2)}`;
      scenarios.set(key ? `${path}:${key}` : path, structuredClone(behavior));
    },
    reset,
    async close() {
      for (const controller of controllers) controller.abort();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      });
    },
  };
}
