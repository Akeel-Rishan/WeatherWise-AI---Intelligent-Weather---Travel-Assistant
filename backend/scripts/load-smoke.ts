import { once } from 'node:events';
import { performance } from 'node:perf_hooks';
import { buildTestApp } from '../test/helpers/app.js';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://local:local@127.0.0.1:5433/weatherwise_test';
process.env.NOMINATIM_USER_AGENT = 'WeatherWiseAI/1.0 (contact: test@example.invalid)';
delete process.env.GEMINI_API_KEY;
const fixture = await buildTestApp({
  RATE_LIMIT_MAX: 250_000,
  WEATHER_RATE_LIMIT_MAX: 250_000,
  LOCATION_RATE_LIMIT_MAX: 250_000,
});
const server = fixture.app.listen(0, '127.0.0.1');
try {
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a local listener.');
  const origin = 'http://127.0.0.1:' + address.port;
  const paths = ['/api/weather/overview?lat=6.9271&lon=79.8612', '/api/locations/search?q=London'];
  const samples: number[] = [];
  let serverErrors = 0,
    otherErrors = 0;
  async function sample(path: string, record = true) {
    const start = performance.now();
    const result = await fetch(origin + path);
    await result.arrayBuffer();
    if (record) samples.push(performance.now() - start);
    if (result.status >= 500) serverErrors++;
    else if (!result.ok) otherErrors++;
  }
  for (const path of paths) await sample(path, false);
  const deadline = performance.now() + 15_000;
  await Promise.all(
    Array.from({ length: 50 }, (_, i) =>
      (async () => {
        while (performance.now() < deadline) await sample(paths[i % paths.length]);
      })(),
    ),
  );
  samples.sort((a, b) => a - b);
  const p95 = samples[Math.ceil(samples.length * 0.95) - 1];
  const upstreamCalls = fixture.upstream.requests.length;
  console.log(
    JSON.stringify(
      {
        clients: 50,
        seconds: 15,
        requests: samples.length,
        p95Ms: Number(p95.toFixed(2)),
        serverErrors,
        otherErrors,
        upstreamCalls,
      },
      null,
      2,
    ),
  );
  if (serverErrors || otherErrors || p95 >= 300 || upstreamCalls > paths.length)
    process.exitCode = 1;
} finally {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    server.closeAllConnections();
  });
  await fixture.close();
}
