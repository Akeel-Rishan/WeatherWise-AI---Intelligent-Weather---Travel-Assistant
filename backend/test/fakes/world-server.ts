import express from 'express';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { z } from 'zod';
import { fakeUpstream, type Behavior } from './fake-upstream.js';
import { entries, type PlaceKey } from './world/places.js';
import { mockMode } from '../../src/lib/test-llm-mode.js';

const leaf = z.discriminatedUnion('kind', [
  z.object({
    kind: z.enum([
      'ok',
      'hang',
      'malformed',
      'empty',
      'upstreamError',
      'partial',
      'nullArrays',
      'truncateArrays',
    ]),
  }),
  z.object({ kind: z.literal('delay'), ms: z.number().int().min(0).max(10_000) }),
  z.object({ kind: z.literal('status'), code: z.number().int().min(400).max(599) }),
]);
const scenario = z
  .strictObject({
    place: z.custom<PlaceKey>((key) => entries.some(([id]) => key === id)).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lon: z.number().min(-180).max(180).optional(),
    path: z
      .enum(['/v1/forecast', '/v1/archive', '/v1/search', '/reverse', '/search'])
      .default('/v1/forecast'),
    behavior: z.union([
      leaf,
      z.object({ kind: z.literal('sequence'), items: z.array(leaf).min(1).max(10) }),
    ]),
  })
  .refine(
    ({ place, lat, lon }) => Boolean(place) || (lat !== undefined && lon !== undefined),
    'Choose a fixture place or both coordinates.',
  );

const world = await fakeUpstream({ port: 4110, world: true });
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
let llm: z.infer<typeof mockMode> = { mode: 'script' };
const scopedModes = new Map<string, z.infer<typeof mockMode>>();

app.get('/health', (_req, res) => {
  res.json({ ready: true, world: 'weatherwise' });
});
app.get('/llm', (req, res) => {
  res.json(typeof req.query.turn === 'string' ? (scopedModes.get(req.query.turn) ?? llm) : llm);
});
app.get('/control/requests', (_req, res) => {
  res.json(
    world.requests.map(({ query, ...item }) => ({ ...item, query: Object.fromEntries(query) })),
  );
});
app.post('/control/scenario', (req, res) => {
  const input = scenario.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ ready: false });
    return;
  }
  const { path, behavior, place, lat, lon } = input.data;
  const scope = place ?? (lat !== undefined && lon !== undefined ? { lat, lon } : undefined);
  world.setScenario(path, behavior as Behavior, scope);
  res.sendStatus(204);
});
app.post('/control/llm', (req, res) => {
  const input = mockMode
    .extend({ user: z.string().min(1).max(1000).optional() })
    .safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ ready: false });
    return;
  }
  const { user, ...mode } = input.data;
  if (user) {
    const key = createHash('sha256').update(user).digest('hex');
    if (scopedModes.size >= 100 && !scopedModes.has(key)) {
      res.sendStatus(409);
      return;
    }
    scopedModes.set(key, mode);
  } else llm = mode;
  res.sendStatus(204);
});
app.post('/control/reset', (_req, res) => {
  llm = { mode: 'script' };
  scopedModes.clear();
  world.reset();
  res.sendStatus(204);
});

const server = app.listen(4111, '127.0.0.1');
try {
  await once(server, 'listening');
} catch (error) {
  await world.close();
  throw error;
}

function close() {
  server.close();
  server.closeAllConnections();
  void world.close();
}

process.once('SIGINT', close);
process.once('SIGTERM', close);
