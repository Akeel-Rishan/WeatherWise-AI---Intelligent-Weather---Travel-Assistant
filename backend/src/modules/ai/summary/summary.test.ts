import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/AppError.js';
import { overviewData } from '../../weather/weather.schemas.js';
import type { LlmProvider, LlmRequest, LlmResponse } from '../llm/types.js';
import { createSummaryBudget, createSummaryGate } from './budget.js';
import { buildSummaryFacts } from './facts.js';
import { getPeriod, summaryClock } from './period.js';
import { buildSummaryPrompt, SUMMARY_FACTS_MAX_BYTES } from './summary-prompt.js';
import { createSummaryService } from './summary.service.js';
import { buildTemplateSummary } from './template.js';
import { buildTips } from './tips.js';
import { verifySummary } from './verify-summary.js';

function fixture(city: string) {
  const file = new URL(
    '../../../../../frontend/src/test/fixtures/weather/' + city + '.json',
    import.meta.url,
  );
  return overviewData.parse(JSON.parse(readFileSync(file, 'utf8')).data);
}
const colombo = fixture('colombo');
const auckland = fixture('auckland');
const now = new Date('2026-12-19T07:00:00Z');
const point = { lat: 6.9271, lon: 79.8612, unit: 'celsius' as const };
const safeText =
  'Temperatures will change as the afternoon progresses. Keep an eye on the weather and leave time to adjust outdoor plans if conditions change.';
const reply = (text = safeText): LlmResponse => ({ text, toolCalls: [], finishReason: 'stop' });
const config = {
  ...env,
  AI_SUMMARY_ENABLED: true,
  AI_GROUNDING_ENABLED: true,
  AI_SUMMARY_TIMEOUT_MS: 1000,
  AI_SUMMARY_MAX_CONCURRENT: 2,
  AI_SUMMARY_MAX_GENERATIONS_PER_HOUR: 30,
};
function setup(overrides: Partial<typeof config> = {}, weather = colombo) {
  const generate = vi
    .fn<(request: LlmRequest) => Promise<LlmResponse>>()
    .mockResolvedValue(reply());
  const provider: LlmProvider = {
    name: 'mock',
    model: 'summary-test',
    isConfigured: () => true,
    generate,
  };
  const overview = vi.fn().mockResolvedValue(weather);
  const service = createSummaryService({
    overview,
    provider: () => provider,
    config: { ...config, ...overrides },
    clock: () => now,
  });
  return { generate, overview, ...service };
}
afterEach(() => vi.useRealTimers());

it('defines all four periods and evaluates simultaneous clocks across offsets', () => {
  expect(Array.from({ length: 24 }, (_, h) => getPeriod(h))).toEqual([
    ...Array(5).fill('night'),
    ...Array(7).fill('morning'),
    ...Array(5).fill('afternoon'),
    ...Array(4).fill('evening'),
    ...Array(3).fill('night'),
  ]);
  expect(summaryClock(now, auckland.location.utcOffsetSeconds)).toMatchObject({
    localTime: '20:00',
    period: 'evening',
  });
  expect(summaryClock(now, -28800)).toMatchObject({
    localTime: '23:00',
    period: 'night',
    localDate: '2026-12-18',
  });
});
it('limits focus to local hours and chooses earliest tied peaks and daylight pairs', () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({
    ...colombo.hourly[0],
    time: '2026-12-19T' + (10 + i) + ':00',
    isDay: i !== 2,
    temperature: i === 2 ? -0.1 : 25,
    precipitationProbability: [100, 100, 60, 60, 10, 10, 60, 60][i],
    precipitation: 0,
  }));
  const facts = buildSummaryFacts({
    overview: { ...colombo, hourly: rows },
    unit: 'celsius',
    nowUtc: now,
  });
  expect(facts.window).toMatchObject({
    minTemp: 0,
    maxTemp: 25,
    hottestAt: '1 PM',
    peakRain: { chance: 60, at: '12 PM' },
    rainWindows: [
      { from: '12 PM', to: '2 PM', peakChance: 60 },
      { from: '4 PM', to: '6 PM', peakChance: 60 },
    ],
    driestWindow: { from: '2 PM', to: '4 PM', maxChance: 10 },
  });
  expect(Object.is(facts.window.minTemp, -0)).toBe(false);
  expect(facts.context.windowLabel).toBe('the rest of today');
  expect(
    buildSummaryFacts({
      overview: colombo,
      nowUtc: new Date('2026-12-19T17:00:00Z'),
      unit: 'celsius',
    }).context.windowLabel,
  ).toBe('tonight and early tomorrow');
});
it('uses original values for Fahrenheit hazard thresholds and omits absent data', () => {
  const overview = {
    ...colombo,
    daily: [],
    hourly: [],
    current: { ...colombo.current, feelsLike: null, temperature: null },
  };
  const none = buildSummaryFacts({ overview, nowUtc: now, unit: 'celsius' });
  expect(none).toMatchObject({
    window: { minTemp: null, peakRain: null, driestWindow: null, totalRainMm: null },
    tomorrow: null,
  });
  expect(buildTemplateSummary(none)).not.toMatch(/null|NaN|undefined/);
  const heat = buildSummaryFacts({
    overview: {
      ...overview,
      hourly: [{ ...colombo.hourly[0], time: '2026-12-19T13:00', temperature: 89.6 }],
    },
    nowUtc: now,
    unit: 'fahrenheit',
  });
  expect(heat.hazards.heat).toBe(true);
  expect(
    buildTips({
      ...heat,
      hazards: { ...heat.hazards, thunderstorm: true },
      window: { ...heat.window, peakRain: { chance: 70, at: '1 PM' } },
    }).map((tip) => tip.kind),
  ).toEqual(['safety', 'umbrella', 'heat']);
});
it('allows only weather facts in the prompt and caps the UTF-8 payload', () => {
  const facts = buildSummaryFacts({ overview: colombo, nowUtc: now, unit: 'celsius' });
  const prompt = buildSummaryPrompt(facts);
  expect(prompt.systemInstruction).toMatch(/DATA only/);
  expect(prompt.systemInstruction).toMatch(/Never convert units/);
  const json = prompt.userMessage.split('\n')[1];
  expect(Buffer.byteLength(json)).toBeLessThanOrEqual(SUMMARY_FACTS_MAX_BYTES);
  expect(json).not.toMatch(/Colombo|latitude|longitude|6\.9271|79\.8612/);
});
it('checks numeric classes, units, explicit times, unlabelled numbers, and formatting', () => {
  const base = buildSummaryFacts({ overview: colombo, nowUtc: now, unit: 'celsius' });
  const facts = {
    ...base,
    now: { ...base.now, temperature: 31 },
    today: { ...base.today, sunrise: '6:02 AM' },
    window: { ...base.window, peakRain: { chance: 60, at: '3 PM' }, hottestAt: '12 PM' },
  };
  expect(
    verifySummary(
      '"Plan for 31°C with a 60% chance around 3pm. Bring rain gear if heading out."',
      facts,
    ).status,
  ).toBe('verified');
  expect(
    verifySummary('Rain is possible around 15:00, while temperatures peak near noon.', facts)
      .status,
  ).toBe('verified');
  expect(
    verifySummary('Rain is possible later this afternoon. Bring a rain jacket.', facts).status,
  ).toBe('verified');
  expect(
    verifySummary('Temperatures near 31°F at 6:42 AM followed by clouds.', facts),
  ).toMatchObject({ unitMismatch: true, timesUngrounded: ['6:42 AM'] });
  expect(
    verifySummary('Expect 31% for a run with 99 additional things.', facts).ungrounded,
  ).toEqual(['31%', '99']);
  expect(verifySummary('# **Rain** might return this afternoon.', facts).formatOk).toBe(false);
  expect(verifySummary('', facts).lengthOk).toBe(false);
  expect(
    verifySummary('Expect 31°C. Rain chance is 60%. Carry a jacket. Take an umbrella.', facts)
      .formatOk,
  ).toBe(false);
});

describe('service', () => {
  it('coalesces concurrent calls, preserves dates on hits, and separates units and periods', async () => {
    const service = setup();
    const all = await Promise.all(Array.from({ length: 10 }, () => service.getSummary(point)));
    expect(all.filter((row) => row.status === 'COALESCED')).toHaveLength(9);
    expect(service.generate).toHaveBeenCalledTimes(1);
    expect(service.generate.mock.calls[0][0]).toMatchObject({
      toolMode: 'none',
      maxOutputTokens: env.AI_SUMMARY_MAX_OUTPUT_TOKENS,
      temperature: env.LLM_TEMPERATURE,
    });
    expect(service.generate.mock.calls[0][0].messages[0]).toMatchObject({ role: 'user' });
    expect(JSON.stringify(service.generate.mock.calls[0][0].messages)).not.toMatch(
      /Colombo|79\.8612/,
    );
    const hit = await service.getSummary(point);
    expect(hit.status).toBe('HIT');
    expect(hit.response.generatedAt).toBe(all[0].response.generatedAt);
    await service.getSummary({ ...point, unit: 'fahrenheit' });
    await service.getSummary({ ...point, now: new Date('2026-12-19T01:00:00Z') });
    expect(service.generate).toHaveBeenCalledTimes(3);
  });
  it('counts a corrective draft against the call budget and shares its signal', async () => {
    const service = setup({ AI_SUMMARY_MAX_GENERATIONS_PER_HOUR: 2 });
    service.generate.mockResolvedValueOnce(
      reply('An unsupported number 999°C appears in this draft.'),
    );
    expect((await service.getSummary(point)).response.mode).toBe('ai');
    expect(service.generate).toHaveBeenCalledTimes(2);
    expect(service.generate.mock.calls[1][0].signal).toBe(service.generate.mock.calls[0][0].signal);
    expect(service.generate.mock.calls[1][0].messages[1]).toMatchObject({
      text: expect.stringContaining('unverified figures'),
    });
    expect((await service.getSummary({ ...point, lat: 8 })).response.degradedReason).toBe('budget');
  });
  it.each([
    ['AI_TIMEOUT', 'ai_timeout'],
    ['AI_UNAVAILABLE', 'ai_unavailable'],
    ['AI_RATE_LIMITED', 'ai_rate_limited'],
    ['AI_BAD_RESPONSE', 'ai_bad_response'],
    ['AI_BLOCKED', 'ai_bad_response'],
  ] as const)('degrades %s to %s', async (code, degradedReason) => {
    const service = setup();
    service.generate.mockRejectedValue(new AppError(code, 'Provider failed'));
    expect((await service.getSummary(point)).response).toMatchObject({
      mode: 'template',
      degradedReason,
    });
  });
  it('uses the short lifetime for a template and stale weather, and retries missed weather reads', async () => {
    vi.useFakeTimers();
    const stale = { ...colombo, meta: { ...colombo.meta, stale: true } };
    const service = setup({ AI_SUMMARY_CACHE_TTL_MS: 1000, AI_SUMMARY_TEMPLATE_TTL_MS: 50 }, stale);
    service.overview.mockRejectedValueOnce(new AppError('UPSTREAM_ERROR', 'Weather unavailable'));
    await expect(service.getSummary(point)).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
    expect(service.generate).not.toHaveBeenCalled();
    expect((await service.getSummary(point)).response.basis.stale).toBe(true);
    expect((await service.getSummary(point)).status).toBe('HIT');
    vi.setSystemTime(Date.now() + 51);
    expect((await service.getSummary(point)).status).toBe('MISS');
    const template = setup({ AI_SUMMARY_ENABLED: false, AI_SUMMARY_TEMPLATE_TTL_MS: 50 });
    expect((await template.getSummary(point)).response.degradedReason).toBe('disabled');
    vi.setSystemTime(Date.now() + 51);
    expect((await template.getSummary(point)).status).toBe('MISS');
    expect(template.generate).not.toHaveBeenCalled();
  });
  it('uses templates when busy, over deadline, or after two invalid drafts', async () => {
    const service = setup({ AI_SUMMARY_MAX_CONCURRENT: 1, AI_SUMMARY_TIMEOUT_MS: 30 });
    service.generate.mockImplementationOnce(() => new Promise(() => undefined));
    const slow = service.getSummary(point);
    await vi.waitFor(() => expect(service.generate).toHaveBeenCalledTimes(1), { interval: 1 });
    expect((await service.getSummary({ ...point, lat: 9 })).response.degradedReason).toBe('busy');
    expect((await slow).response.degradedReason).toBe('ai_timeout');
    service.generate.mockResolvedValue(
      reply('The unsupported number 999°C is never a valid reading.'),
    );
    expect((await service.getSummary({ ...point, lat: 10 })).response.degradedReason).toBe(
      'grounding_failed',
    );
  });
});
it('releases the concurrency slot and expires budget entries at one hour', () => {
  let now = 0;
  const budget = createSummaryBudget(1, () => now);
  const gate = createSummaryGate(1);
  const release = gate.acquire();
  expect(budget.take()).toBe(true);
  expect(budget.take()).toBe(false);
  expect(gate.acquire()).toBeNull();
  release?.();
  now = 3_600_000;
  expect(budget.take()).toBe(true);
  expect(gate.acquire()).not.toBeNull();
});
