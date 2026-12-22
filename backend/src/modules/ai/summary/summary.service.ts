import { currentTime } from '../../../lib/clock.js';
import { env } from '../../../config/env.js';
import { LruTtlCache } from '../../../lib/cache.js';
import { AppError } from '../../../utils/AppError.js';
import { logger } from '../../../utils/logger.js';
import { roundCoordinate } from '../../weather/lib/coordinates.js';
import { getOverview } from '../../weather/weather.service.js';
import type { TemperatureUnit } from '../../weather/weather.types.js';
import { getLlmProvider } from '../llm/factory.js';
import type { LlmMessage, LlmProvider } from '../llm/types.js';
import { createSummaryBudget, createSummaryGate } from './budget.js';
import { buildSummaryFacts, type SummaryFacts } from './facts.js';
import { getTitle, summaryClock } from './period.js';
import { buildSummaryPrompt, SUMMARY_PROMPT_VERSION } from './summary-prompt.js';
import type { SummaryResponse } from './summary.schemas.js';
import { buildTemplateSummary } from './template.js';
import { buildTips } from './tips.js';
import { cleanSummary, verifySummary } from './verify-summary.js';

type Config = Pick<
  typeof env,
  | 'AI_SUMMARY_ENABLED'
  | 'AI_SUMMARY_CACHE_TTL_MS'
  | 'AI_SUMMARY_TEMPLATE_TTL_MS'
  | 'AI_SUMMARY_TIMEOUT_MS'
  | 'AI_SUMMARY_MAX_OUTPUT_TOKENS'
  | 'AI_SUMMARY_MAX_GENERATIONS_PER_HOUR'
  | 'AI_SUMMARY_MAX_CONCURRENT'
  | 'AI_GROUNDING_ENABLED'
  | 'LLM_TEMPERATURE'
> &
  Partial<Pick<typeof env, 'AI_ENABLED' | 'NODE_ENV'>>;
type Options = {
  lat: number;
  lon: number;
  unit: TemperatureUnit;
  now?: Date;
  skipLlm?: boolean;
  skipCache?: boolean;
};
type Cached = { response: SummaryResponse; facts: SummaryFacts; llmCalls: number };
type Reason = NonNullable<SummaryResponse['degradedReason']>;
const emptyGrounding = { status: 'not_applicable', claimsChecked: 0, ungroundedCount: 0 } as const;

function providerReason(error: unknown, signal: AbortSignal): Reason {
  if (signal.aborted) return 'ai_timeout';
  if (error instanceof AppError) {
    if (error.code === 'AI_TIMEOUT') return 'ai_timeout';
    if (error.code === 'AI_RATE_LIMITED') return 'ai_rate_limited';
    if (error.code === 'AI_BAD_RESPONSE' || error.code === 'AI_BLOCKED') return 'ai_bad_response';
  }
  return 'ai_unavailable';
}

export function createSummaryService({
  overview = getOverview,
  provider = getLlmProvider,
  config = env,
  clock = currentTime,
  budgetClock = Date.now,
  onDraft,
}: {
  overview?: typeof getOverview;
  provider?: () => LlmProvider;
  config?: Config;
  clock?: () => Date;
  budgetClock?: () => number;
  onDraft?: (draft: ReturnType<typeof verifySummary>, attempt: number) => void;
} = {}) {
  const cache = new LruTtlCache<Cached>(config.NODE_ENV === 'production' ? 256 : 2048);
  const budget = createSummaryBudget(config.AI_SUMMARY_MAX_GENERATIONS_PER_HOUR, budgetClock);
  const gate = createSummaryGate(config.AI_SUMMARY_MAX_CONCURRENT);
  const counters = {
    summariesGenerated: 0,
    summaryTemplate: 0,
    summaryCacheHits: 0,
    summaryGroundingFails: 0,
    summaryBudgetHits: 0,
  };

  async function getSummary({ lat, lon, unit, now: pinnedNow, skipLlm, skipCache }: Options) {
    const started = performance.now();
    const weather = await overview(
      { lat, lon, unit, days: 2, hours: 24 },
      pinnedNow ? { now: pinnedNow } : undefined,
    );
    const now = pinnedNow ?? clock();
    const local = summaryClock(now, weather.location.utcOffsetSeconds);
    const key = [
      'ai',
      'summary',
      'v' + SUMMARY_PROMPT_VERSION,
      roundCoordinate(lat, 2).toFixed(2),
      roundCoordinate(lon, 2).toFixed(2),
      unit,
      local.localDate,
      local.period,
      ...(pinnedNow ? ['pinned', local.localTime] : []),
      ...(skipLlm || config.AI_ENABLED === false ? ['template'] : []),
    ].join(':');
    async function load(): Promise<Cached> {
      counters.summariesGenerated++;
      const facts = buildSummaryFacts({ overview: weather, nowUtc: now, unit });
      const { period } = local;
      const base = {
        tips: buildTips(facts),
        period,
        title: getTitle(period),
        basis: {
          localDate: local.localDate,
          localTime: local.localTime,
          timezone: weather.location.timezone,
          fetchedAt: weather.meta.fetchedAt,
          cached: weather.meta.cached,
          stale: weather.meta.stale,
          source: weather.meta.source,
          unit,
          units: weather.meta.units,
        },
      };
      let llmCalls = 0;
      function result(
        text: string,
        mode: SummaryResponse['mode'],
        degradedReason: Reason | null,
        grounding: SummaryResponse['grounding'],
      ): Cached {
        return {
          response: {
            ...base,
            summary: { text },
            mode,
            degradedReason,
            grounding,
            generatedAt: clock().toISOString(),
          },
          facts,
          llmCalls,
        };
      }
      function fallback(reason: Reason, grounding: SummaryResponse['grounding'] = emptyGrounding) {
        counters.summaryTemplate++;
        if (reason === 'grounding_failed') counters.summaryGroundingFails++;
        if (reason === 'budget') counters.summaryBudgetHits++;
        return result(buildTemplateSummary(facts), 'template', reason, grounding);
      }
      if (config.AI_ENABLED === false || !config.AI_SUMMARY_ENABLED || skipLlm)
        return fallback('disabled');
      const llm = provider();
      if (!llm.isConfigured()) return fallback('ai_unavailable');
      const release = gate.acquire();
      if (!release) return fallback('busy');
      const signal = AbortSignal.timeout(config.AI_SUMMARY_TIMEOUT_MS);
      try {
        const { systemInstruction, userMessage } = buildSummaryPrompt(facts);
        const messages: LlmMessage[] = [{ role: 'user', text: userMessage }];
        for (let attempt = 0; attempt < 2; attempt++) {
          signal.throwIfAborted();
          if (!budget.take()) return fallback('budget');
          llmCalls++;
          const raw = await generateWithDeadline(llm, {
            systemInstruction,
            messages,
            signal,
            temperature: config.LLM_TEMPERATURE,
            toolMode: 'none',
            maxOutputTokens: config.AI_SUMMARY_MAX_OUTPUT_TOKENS,
            maxRetries: 0,
          });
          if (raw.toolCalls.length || !raw.text) return fallback('ai_bad_response');
          const draft = verifySummary(raw.text, facts);
          onDraft?.(draft, attempt + 1);
          if (draft.status === 'verified')
            return result(cleanSummary(raw.text), 'ai', null, {
              status: 'verified',
              claimsChecked: draft.claimsChecked,
              ungroundedCount: 0,
            });
          if (!config.AI_GROUNDING_ENABLED || attempt === 1)
            return fallback('grounding_failed', {
              status: 'unverified',
              claimsChecked: draft.claimsChecked,
              ungroundedCount:
                draft.ungrounded.length + draft.timesUngrounded.length + Number(draft.unitMismatch),
            });
          // Never send a rejected draft back to the provider. It could contain a place name.
          const problems = [
            draft.ungrounded.length ? 'unverified figures' : null,
            draft.timesUngrounded.length ? 'unverified times' : null,
            draft.unitMismatch ? 'unit mismatch' : null,
            !draft.formatOk ? 'format or length' : null,
          ]
            .filter(Boolean)
            .join(', ');
          messages.push({
            role: 'user',
            text:
              'Rewrite using only values from DATA. Correct these issues: ' +
              problems +
              '. Use at most two measurements and one clock time. Leave out extra numbers. Same rules; output only the text.',
          });
        }
        return fallback('grounding_failed');
      } catch (error) {
        return fallback(providerReason(error, signal));
      } finally {
        release();
      }
    }
    // Clock pinning and forced templates are diagnostic and never share the production key.
    const cached = skipCache
      ? { value: await load(), status: 'MISS' as const, coalesced: false }
      : await cache.getOrSet(
          key,
          (value) =>
            value.response.mode === 'ai' && !value.response.basis.stale
              ? config.AI_SUMMARY_CACHE_TTL_MS
              : config.AI_SUMMARY_TEMPLATE_TTL_MS,
          load,
          { reportCoalesced: true },
        );
    const status = cached.coalesced ? 'COALESCED' : cached.status === 'HIT' ? 'HIT' : 'MISS';
    if (status === 'HIT') counters.summaryCacheHits++;
    const { response, facts } = cached.value;
    logger.info(
      {
        mode: response.mode,
        degradedReason: response.degradedReason,
        period: response.period,
        cache: status,
        llmCalls: status === 'MISS' ? cached.value.llmCalls : 0,
        claimsChecked: response.grounding.claimsChecked,
        ungroundedCount: response.grounding.ungroundedCount,
        latencyMs: Math.round(performance.now() - started),
      },
      'AI summary completed',
    );
    return {
      response: weather.meta.stale
        ? { ...response, basis: { ...response.basis, stale: true } }
        : response,
      facts,
      status,
    };
  }
  return { getSummary, metrics: () => ({ ...counters }) };
}
function generateWithDeadline(
  provider: LlmProvider,
  request: Parameters<LlmProvider['generate']>[0] & { signal: AbortSignal },
) {
  const { signal } = request;
  return new Promise<Awaited<ReturnType<LlmProvider['generate']>>>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    void Promise.resolve()
      .then(() => {
        signal.throwIfAborted();
        return provider.generate(request);
      })
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort));
  });
}
export const summaryService = createSummaryService();
