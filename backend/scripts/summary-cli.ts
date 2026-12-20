import 'dotenv/config';
import { parseArgs } from 'node:util';
import { summaryDevBody } from '../src/modules/ai/summary/summary.schemas.js';
import { summaryService } from '../src/modules/ai/summary/summary.service.js';
import { buildSummaryPrompt } from '../src/modules/ai/summary/summary-prompt.js';
import { buildTemplateSummary } from '../src/modules/ai/summary/template.js';

const { values } = parseArgs({
  options: {
    lat: { type: 'string' },
    lon: { type: 'string' },
    unit: { type: 'string' },
    now: { type: 'string' },
    facts: { type: 'boolean' },
    'no-llm': { type: 'boolean' },
    prompt: { type: 'boolean' },
  },
});
const input = summaryDevBody.parse({
  lat: values.lat,
  lon: values.lon,
  unit: values.unit,
  nowIso: values.now,
  skipLlm: values['no-llm'],
});
const started = performance.now();
const { response, facts, status } = await summaryService.getSummary({
  ...input,
  now: input.nowIso ? new Date(input.nowIso) : undefined,
});
console.log(
  JSON.stringify(
    {
      ...response,
      cache: status,
      latencyMs: Math.round(performance.now() - started),
      words: response.summary.text.trim().split(/\s+/).length,
      ...(values.facts ? { facts, template: buildTemplateSummary(facts) } : {}),
      ...(values.prompt ? { prompt: buildSummaryPrompt(facts) } : {}),
    },
    null,
    2,
  ),
);
