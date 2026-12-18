import 'dotenv/config';

import { env } from '../src/config/env.js';
import { overviewResponse } from '../src/modules/weather/weather.schemas.js';

const base = env.API_SERVER_URL ?? `http://localhost:${env.PORT}`;
const places = [
  { name: 'Colombo', lat: 6.9271, lon: 79.8612 },
  { name: 'Ella', lat: 6.8667, lon: 81.0466 },
  { name: 'Nuwara Eliya', lat: 6.9497, lon: 80.7891 },
  { name: 'Auckland', lat: -36.8485, lon: 174.7633 },
  { name: 'Honolulu', lat: 21.3069, lon: -157.8583 },
];
const rows = [];

for (const { name, lat, lon } of places) {
  const url = new URL('/api/weather/overview', base);
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lon));
  const startedAt = performance.now();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) {
      process.exitCode = 1;
      rows.push({ place: name, condition: `HTTP ${response.status}` });
      continue;
    }
    const { data } = overviewResponse.parse(await response.json());
    rows.push({
      place: name,
      localTime: data.current.observedAt,
      temp:
        data.current.temperature == null
          ? '—'
          : `${data.current.temperature} ${data.meta.units.temperature}`,
      condition: data.current.condition.label,
      precipProb: data.current.precipitationProbability,
      hourly: data.hourly.length,
      daily: data.daily.length,
      latencyMs: Math.round(performance.now() - startedAt),
      cache: response.headers.get('X-Cache'),
    });
  } catch {
    process.exitCode = 1;
    rows.push({ place: name, condition: 'Request failed' });
  }
}

console.table(rows);
