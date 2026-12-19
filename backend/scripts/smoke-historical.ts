import 'dotenv/config';

import { env } from '../src/config/env.js';
import { historicalResponse } from '../src/modules/weather/historical.schemas.js';
import { addDays, dateInTimeZone } from '../src/modules/weather/lib/time.js';

const base = env.API_SERVER_URL ?? `http://localhost:${env.PORT}`;
const now = new Date();
const colombo = { lat: 6.9271, lon: 79.8612 };
const colomboToday = dateInTimeZone(now, 'Asia/Colombo');
const aucklandToday = dateInTimeZone(now, 'Pacific/Auckland');
const previousYear = Number(colomboToday.slice(0, 4)) - 1;
const cases = [
  { name: 'Colombo Dec 1–10', ...colombo, startDate: '2026-12-01', endDate: '2026-12-10' },
  {
    name: 'Colombo last 7 days',
    ...colombo,
    startDate: addDays(colomboToday, -7),
    endDate: addDays(colomboToday, -1),
  },
  {
    name: `Colombo ${previousYear}`,
    ...colombo,
    startDate: `${previousYear}-01-01`,
    endDate: `${previousYear}-12-31`,
  },
  {
    name: 'Auckland last 3 days',
    lat: -36.8485,
    lon: 174.7633,
    startDate: addDays(aucklandToday, -3),
    endDate: addDays(aucklandToday, -1),
  },
];
const rows = [];
for (const { name, lat, lon, startDate, endDate } of cases) {
  const url = new URL('/api/weather/historical', base);
  url.search = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    startDate,
    endDate,
  }).toString();
  const startedAt = performance.now();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) {
      process.exitCode = 1;
      rows.push({ case: name, error: `HTTP ${response.status}` });
      continue;
    }
    const { data } = historicalResponse.parse(await response.json());
    const { coverage, temperature, precipitation, provisionalDays } = data.stats;
    const show = (value: number | null | undefined) => value ?? '—';
    rows.push({
      case: name,
      days: data.range.days,
      daysWithData: coverage.daysWithData,
      origins: `${data.range.days - provisionalDays} archive / ${provisionalDays} recent`,
      minMaxAvg: `${show(temperature.min?.value)} / ${show(temperature.max?.value)} / ${show(temperature.mean)} ${data.units.temperature}`,
      precipitationMm: precipitation.total,
      provisionalDays,
      latencyMs: Math.round(performance.now() - startedAt),
      cache: response.headers.get('X-Cache'),
    });
  } catch {
    process.exitCode = 1;
    rows.push({ case: name, error: 'Request or response validation failed' });
  }
}
console.table(rows);
