import { currentTime } from '../../../lib/clock.js';
import { createHash } from 'node:crypto';
import { env } from '../../../config/env.js';
import { LruTtlCache } from '../../../lib/cache.js';
import { AppError } from '../../../utils/AppError.js';
import { getLlmProvider } from '../../ai/llm/factory.js';
import { untilAbort } from '../../ai/chat/abort.js';
import { createSummaryBudget, createSummaryGate } from '../../ai/summary/budget.js';
import type { LlmMessage } from '../../ai/llm/types.js';
import { getTripPlan } from '../plan.service.js';
import type { TripInput, TripOverview } from '../trip.types.js';
import { overviewFacts } from './facts.js';
import { overviewMessages, TRIP_OVERVIEW_PROMPT_VERSION } from './prompt.js';
import { tripOverviewTemplate } from './template.js';
import { verifyTripOverview } from './verify.js';

export function createTripOverviewService({
  plan = getTripPlan,
  provider = getLlmProvider,
  config = env,
  clock = currentTime,
} = {}) {
  const cache = new LruTtlCache<TripOverview>(config.NODE_ENV === 'production' ? 128 : 1024);
  const budget = createSummaryBudget(config.AI_TRIP_OVERVIEW_MAX_GENERATIONS_PER_HOUR, Date.now);
  const gate = createSummaryGate(config.AI_SUMMARY_MAX_CONCURRENT);
  const metrics = {
    tripOverviewsGenerated: 0,
    tripOverviewTemplate: 0,
    tripOverviewGroundingFails: 0,
  };
  async function inspect(input: TripInput & { now?: Date }, skipLlm = false) {
    const weather = await plan(input);
    const facts = overviewFacts(weather);
    const { systemInstruction, userMessage } = overviewMessages(facts);
    const key =
      'ai:trip-overview:v' +
      TRIP_OVERVIEW_PROMPT_VERSION +
      ':' +
      weather.rules.tripRulesVersion +
      ':' +
      createHash('sha256')
        .update(
          JSON.stringify([
            weather.destination.latitude.toFixed(2),
            weather.destination.longitude.toFixed(2),
            weather.trip.startDate,
            weather.trip.endDate,
            weather.trip.includeTravelDays,
            weather.rules.rulesVersion,
            weather.meta.stale,
            facts,
            skipLlm,
          ]),
        )
        .digest('hex');
    let calls = 0;
    async function load(): Promise<TripOverview> {
      const base = {
        basis: { fetchedAt: weather.meta.fetchedAt, stale: weather.meta.stale, unit: weather.unit },
        generatedAt: clock().toISOString(),
      };
      function fallback(
        degradedReason: string,
        grounding: TripOverview['grounding'] = {
          status: 'not_applicable',
          claimsChecked: 0,
          ungroundedCount: 0,
        },
      ): TripOverview {
        metrics.tripOverviewTemplate++;
        if (degradedReason === 'grounding_failed') metrics.tripOverviewGroundingFails++;
        return {
          ...base,
          overview: { text: tripOverviewTemplate(facts) },
          mode: 'template',
          degradedReason,
          grounding,
        };
      }
      if (skipLlm || !config.AI_ENABLED || !config.AI_TRIP_OVERVIEW_ENABLED)
        return fallback('disabled');
      const llm = provider();
      if (!llm.isConfigured()) return fallback('ai_unavailable');
      const release = gate.acquire();
      if (!release) return fallback('busy');
      const signal = AbortSignal.timeout(config.AI_TRIP_OVERVIEW_TIMEOUT_MS);
      const messages: LlmMessage[] = [{ role: 'user', text: userMessage }];
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          if (!budget.take()) return fallback('budget');
          calls++;
          metrics.tripOverviewsGenerated++;
          const raw = await untilAbort(
            () =>
              llm.generate({
                systemInstruction,
                messages,
                toolMode: 'none',
                signal,
                maxOutputTokens: config.AI_TRIP_OVERVIEW_MAX_OUTPUT_TOKENS,
                maxRetries: 0,
              }),
            signal,
          );
          if (!raw.text || raw.toolCalls.length) return fallback('ai_bad_response');
          const { text, status, claimsChecked, ungroundedCount } = verifyTripOverview(
            raw.text,
            facts,
            weather,
          );
          if (status === 'verified')
            return {
              ...base,
              overview: { text },
              mode: 'ai',
              degradedReason: null,
              grounding: { status, claimsChecked, ungroundedCount },
            };
          if (attempt === 1)
            return fallback('grounding_failed', { status, claimsChecked, ungroundedCount });
          messages.push({
            role: 'user',
            text: 'Try again using only DATA. Check weekdays, units, exact numbers and times, packing essentials, and plain-text length. Omit place and venue names.',
          });
        }
        return fallback('grounding_failed');
      } catch (error) {
        if (signal.aborted) return fallback('ai_timeout');
        if (error instanceof AppError) {
          if (error.code === 'AI_TIMEOUT') return fallback('ai_timeout');
          if (error.code === 'AI_RATE_LIMITED') return fallback('ai_rate_limited');
          if (error.code === 'AI_BAD_RESPONSE' || error.code === 'AI_BLOCKED')
            return fallback('ai_bad_response');
        }
        return fallback('ai_unavailable');
      } finally {
        release();
      }
    }
    const result = await cache.getOrSet(
      key,
      (v) =>
        v.mode === 'template' || v.basis.stale
          ? config.AI_TRIP_OVERVIEW_TEMPLATE_TTL_MS
          : config.AI_TRIP_OVERVIEW_CACHE_TTL_MS,
      load,
      { reportCoalesced: true },
    );
    return {
      response: result.value,
      facts,
      prompt: { systemInstruction, userMessage },
      cache: result.status,
      calls,
    };
  }
  return {
    getTripOverview: async (input: TripInput & { now?: Date }, skipLlm = false) =>
      (await inspect(input, skipLlm)).response,
    inspect,
    metrics: () => ({ ...metrics }),
  };
}
export const tripOverviewService = createTripOverviewService();
export const { getTripOverview } = tripOverviewService;
