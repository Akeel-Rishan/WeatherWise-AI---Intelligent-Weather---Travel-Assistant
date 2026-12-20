import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { env } from '../src/config/env.js';
import { createMockProvider } from '../src/modules/ai/llm/mock.provider.js';
import { createSummaryService } from '../src/modules/ai/summary/summary.service.js';
import { verifySummary } from '../src/modules/ai/summary/verify-summary.js';
import { getLocalClock } from '../src/modules/weather/weather.service.js';
import type { TemperatureUnit } from '../src/modules/weather/weather.types.js';

const places = [
  ['Colombo', 6.9271, 79.8612],
  ['Ella', 6.872, 81.047],
  ['Nuwara Eliya', 6.9497, 80.7891],
  ['Auckland', -36.85, 174.76],
  ['Los Angeles', 34.05, -118.24],
  ['Reykjavik', 64.14, -21.94],
  ['Dubai', 25.2, 55.27],
  ['Singapore', 1.29, 103.85],
  ['Kathmandu', 27.72, 85.32],
  ['Honolulu', 21.31, -157.86],
  ['Oslo', 59.91, 10.75],
  ['Nairobi', -1.29, 36.82],
] as const;
const { values } = parseArgs({
  options: {
    mock: { type: 'boolean' },
    live: { type: 'boolean' },
    'delay-ms': { type: 'string' },
    now: { type: 'string' },
  },
});
if (!values.mock && !values.live) {
  console.log(
    'Use --live for a paid Gemini evaluation or --mock to evaluate the pipeline without model calls.',
  );
  process.exit(0);
}
if (!values.mock && !env.GEMINI_API_KEY) {
  console.log('Live summary evaluation skipped because GEMINI_API_KEY is unconfigured.');
  process.exit(0);
}
const delay = Math.max(0, Number(values['delay-ms'] ?? 250));
if (!Number.isFinite(delay)) throw new Error('Use a number for --delay-ms.');
const date = values.now ? new Date(values.now) : new Date();
if (!Number.isFinite(date.getTime())) throw new Error('Use an ISO datetime for --now.');
const mock = createMockProvider(
  () => ({
    text: 'Review the latest readings and keep an eye on conditions as the day progresses. If your plans are flexible, leave enough time to adjust your outdoor activities as the weather changes.',
    toolCalls: [],
    finishReason: 'stop',
  }),
  false,
);
const draftFailures: string[] = [];
const service = createSummaryService({
  ...(values.mock ? { provider: () => mock } : {}),
  onDraft(draft, attempt) {
    if (draft.status === 'verified') return;
    const issues = [
      ...draft.ungrounded,
      ...draft.timesUngrounded,
      ...(!draft.formatOk ? ['format or count'] : []),
      ...(draft.unitMismatch ? ['unit mismatch'] : []),
    ];
    draftFailures.push('Attempt ' + attempt + ': ' + issues.join(', '));
  },
});
type Row = {
  name: string;
  unit: TemperatureUnit;
  period: string;
  mode: string;
  reason: string | null;
  verified: boolean;
  words: number;
  latencyMs: number;
  placeMention: boolean;
  unitMismatch: boolean;
  failures: string[];
  text?: string;
};
const rows: Row[] = [];
for (const [index, [name, lat, lon]] of places.entries()) {
  let offset = 0;
  try {
    offset = (await getLocalClock(lat, lon, () => date)).utcOffsetSeconds;
  } catch {
    // The subsequent weather lookup reports the failure in its evaluation row.
  }
  const localDate = new Date(date.getTime() + offset * 1000).toISOString().slice(0, 10);
  const periods =
    index < 4
      ? [6, 13, 18, 22]
      : [Number(new Date(date.getTime() + offset * 1000).toISOString().slice(11, 13))];
  for (const hour of periods) {
    const now = new Date(
      Date.parse(localDate + 'T' + String(hour).padStart(2, '0') + ':00:00Z') - offset * 1000,
    );
    for (const unit of ['celsius', 'fahrenheit'] as const) {
      const start = performance.now();
      draftFailures.length = 0;
      try {
        const { response, facts } = await service.getSummary({
          lat,
          lon,
          unit,
          now,
          skipCache: true,
        });
        const text = response.summary.text;
        const check = verifySummary(text, facts);
        const placeMention = new RegExp('\\b' + name + '\\b', 'i').test(text);
        rows.push({
          name,
          unit,
          period: response.period,
          mode: response.mode,
          reason: response.degradedReason,
          verified: response.grounding.status === 'verified',
          words: text.trim().split(/\s+/).length,
          latencyMs: Math.round(performance.now() - start),
          placeMention,
          unitMismatch: check.unitMismatch,
          failures: [...draftFailures],
          text,
        });
      } catch (error) {
        rows.push({
          name,
          unit,
          period: String(hour),
          mode: 'error',
          reason: null,
          verified: false,
          words: 0,
          latencyMs: Math.round(performance.now() - start),
          placeMention: false,
          unitMismatch: false,
          failures: [error instanceof Error ? error.name : 'Weather lookup error'],
        });
      }
      await pause(delay);
    }
  }
}
const fraction = (count: number) => Math.round((1000 * count) / Math.max(1, rows.length)) / 10;
const durations = rows.map((row) => row.latencyMs).sort((a, b) => a - b);
const percentile = (pct: number) =>
  durations[Math.max(0, Math.ceil(pct * durations.length) - 1)] ?? null;
const breakdown = Object.fromEntries(
  [...new Set(rows.map((row) => row.reason ?? row.mode))].map((mode) => [
    mode,
    rows.filter((row) => (row.reason ?? row.mode) === mode).length,
  ]),
);
const stats = {
  runs: rows.length,
  aiModePct: fraction(rows.filter((row) => row.mode === 'ai').length),
  verifiedPct: fraction(rows.filter((row) => row.verified).length),
  templatePct: fraction(rows.filter((row) => row.mode === 'template').length),
  wordsWithinTargetPct: fraction(rows.filter((row) => row.words >= 35 && row.words <= 70).length),
  placeMentions: rows.filter((row) => row.placeMention).length,
  unitMismatches: rows.filter((row) => row.unitMismatch).length,
  p50Ms: percentile(0.5),
  p95Ms: percentile(0.95),
  breakdown,
};
await mkdir('evals', { recursive: true });
const file = 'evals/summary-report-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
await writeFile(file, JSON.stringify({ stats, rows }, null, 2) + '\n');
console.table(
  rows.map((row) => ({ ...row, failures: row.failures.join(', ') })),
  [
    'name',
    'unit',
    'period',
    'mode',
    'reason',
    'verified',
    'words',
    'latencyMs',
    'placeMention',
    'unitMismatch',
    'failures',
  ],
);
console.log(JSON.stringify(stats, null, 2));
console.log('Report saved to ' + file);
if (stats.aiModePct < 90 || stats.placeMentions || stats.unitMismatches) process.exitCode = 1;
