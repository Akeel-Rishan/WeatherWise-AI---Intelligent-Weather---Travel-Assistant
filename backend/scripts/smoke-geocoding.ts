import 'dotenv/config';

import { env } from '../src/config/env.js';
import { searchResponse } from '../src/modules/locations/locations.schemas.js';
import { AppError } from '../src/utils/AppError.js';

const base = env.API_SERVER_URL ?? `http://localhost:${env.PORT}`;
const queries = ['London', 'Ella', 'Colombo', '00100', 'Sigiriya Rock', '6.9271,79.8612'];
const rows = [];

for (const query of queries) {
  const url = new URL('/api/locations/search', base);
  url.searchParams.set('q', query);
  const start = performance.now();
  try {
    // Use the running API so smoke and application traffic share the same limiter and cache.
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw AppError.upstream(`HTTP ${response.status}`);
    const { data } = searchResponse.parse(await response.json());
    rows.push({
      query,
      count: data.count,
      first: data.results[0]?.displayName ?? '—',
      source: data.source,
      latencyMs: Math.round(performance.now() - start),
    });
  } catch (error) {
    process.exitCode = 1;
    rows.push({
      query,
      count: 0,
      first: error instanceof AppError ? error.message : 'Request failed',
      source: 'error',
      latencyMs: Math.round(performance.now() - start),
    });
  }
}

console.table(rows);
