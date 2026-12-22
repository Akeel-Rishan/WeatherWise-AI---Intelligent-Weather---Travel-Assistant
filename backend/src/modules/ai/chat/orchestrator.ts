import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/AppError.js';
import { logger } from '../../../utils/logger.js';
import { clockInTimeZone } from '../../weather/lib/time.js';
import { getLocalClock } from '../../weather/weather.service.js';
import { summarizeLocation } from '../lib/location-ref.js';
import { llmBadResponse, llmTimeout, llmUnavailable } from '../llm/errors.js';
import type { LlmMessage, LlmProvider, LlmResponse } from '../llm/types.js';
import { fail, type ResolvedLocationSummary, type ToolContext } from '../tools/types.js';
import { untilAbort } from './abort.js';
import {
  buildCards,
  buildSources,
  clarificationText,
  getClarification,
  reportTool,
} from './cards.js';
import type {
  ChatBody,
  ChatEvent,
  ChatResponse,
  Clarification,
  DegradedReason,
} from './chat.schemas.js';
import { runFallback } from './fallback/fallback.service.js';
import { findActivity, updateFocus } from './focus.js';
import { rankingViolations } from './grounding/ranking-check.js';
import { comparisonIntent } from './fallback/compare-intent.js';
import { routeMessage } from './fallback/router.js';
import { venueScopeReply } from './fallback/trip-intent.js';
import { namedVenues, unlistedPacking } from './grounding/pack-check.js';
import { object, string } from './data.js';
import { buildFactIndex } from './grounding/fact-index.js';
import { verifyAnswer } from './grounding/verify.js';
import { buildHistory } from './history.js';
import { fixedReply, normalizeReply, redirect } from './input.js';
import type { Session } from './session-store.js';
import { buildSuggestions } from './suggestions.js';
import { buildSystemPrompt, STATIC_POLICY } from './system-prompt.js';
import { createToolRunner, type ChatTools } from './tool-runner.js';

export type ChatRunConfig = Pick<
  typeof env,
  | 'AI_CHAT_TIMEOUT_MS'
  | 'AI_MAX_ITERATIONS'
  | 'AI_HISTORY_TURNS'
  | 'AI_MAX_TOOL_CALLS_PER_REQUEST'
  | 'AI_GROUNDING_ENABLED'
  | 'AI_FALLBACK_ENABLED'
> &
  Partial<Pick<typeof env, 'AI_ENABLED'>>;
export type ChatDependencies = {
  provider: LlmProvider;
  tools: ChatTools;
  config: ChatRunConfig;
  now: () => Date;
};
type Draft = Omit<ChatResponse, 'sessionId' | 'sessionReset' | 'messageId' | 'turn'>;
const noGrounding = { status: 'not_applicable', claimsChecked: 0, ungroundedCount: 0 } as const;
const providerReasons: Partial<Record<AppError['code'], DegradedReason>> = {
  AI_UNAVAILABLE: 'ai_unavailable',
  AI_TIMEOUT: 'ai_timeout',
  AI_RATE_LIMITED: 'ai_rate_limited',
  AI_BAD_RESPONSE: 'ai_bad_response',
};

export async function runChatTurn({
  session,
  message,
  context,
  locationChoice,
  signal,
  onEvent = () => undefined,
  deps,
}: {
  session: Session;
  message: string;
  context: ChatBody['context'];
  locationChoice?: ResolvedLocationSummary;
  signal: AbortSignal;
  onEvent?: (event: ChatEvent) => void;
  deps: ChatDependencies;
}) {
  const started = performance.now();
  const { provider, tools, config } = deps;
  const instant = deps.now();
  const unit = context?.unit ?? 'celsius';
  const selected = context?.selectedLocation;
  const initialFocus = {
    ...session.focus,
    location: locationChoice ?? session.focus.location,
    activity: findActivity(message) ?? session.focus.activity,
  };
  const comparison = comparisonIntent(
    locationChoice ? (session.turns.at(-1)?.userText ?? message) : message,
    initialFocus,
  );
  const routed = routeMessage(message, { focus: initialFocus, selectedLocation: selected });
  const trip = routed.intent === 'trip' ? routed : undefined;
  const selectedSummary = selected
    ? summarizeLocation({
        ...selected,
        admin1: selected.admin1 ?? null,
        country: selected.country ?? null,
        countryCode: selected.countryCode ?? null,
        timezone: selected.timezone ?? null,
        displayName: [selected.name, selected.admin1, selected.country].filter(Boolean).join(', '),
      })
    : undefined;
  const budget = { remaining: config.AI_MAX_TOOL_CALLS_PER_REQUEST };
  const toolContext: ToolContext = {
    unit,
    defaultLocation: selected
      ? {
          name: selected.name,
          latitude: selected.latitude,
          longitude: selected.longitude,
          timezone: selected.timezone ?? undefined,
          countryCode: selected.countryCode ?? undefined,
        }
      : undefined,
    now: () => instant,
    budget,
    locale: 'en',
    locationChoice,
  };
  const runner = createToolRunner({
    tools,
    context: toolContext,
    choice: locationChoice,
    authorized: [initialFocus.location, selectedSummary].filter((place) => place != null),
    message,
    tripFollowUp:
      trip?.follow && trip.location.kind === 'focus'
        ? {
            ...trip.args,
            location: {
              latitude: trip.location.latitude,
              longitude: trip.location.longitude,
              name: trip.location.name,
            },
          }
        : undefined,
    comparisonFollowUp:
      comparison && locationChoice && session.pendingComparisonPlace
        ? {
            ...comparison,
            places: comparison.places.map((place) =>
              place.toLowerCase() === session.pendingComparisonPlace?.toLowerCase()
                ? locationChoice.displayName.text
                : place,
            ),
          }
        : comparison &&
            initialFocus.comparisonPlaces?.length &&
            /^(?:what|how) about\b/i.test(message)
          ? comparison
          : undefined,
    emit: onEvent,
  });
  const reserve =
    config.AI_FALLBACK_ENABLED || config.AI_ENABLED === false
      ? Math.min(4500, Math.floor(config.AI_CHAT_TIMEOUT_MS / 4))
      : 0;
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(config.AI_CHAT_TIMEOUT_MS)]);
  const aiDeadline = AbortSignal.any([
    deadline,
    AbortSignal.timeout(config.AI_CHAT_TIMEOUT_MS - reserve),
  ]);
  let iterations = 0,
    inputTokens: number | null = null,
    outputTokens: number | null = null,
    llmMs = 0,
    verifyMs = 0;
  let grounding: ChatResponse['grounding'] = noGrounding;
  let rejectedClaims: string[] = [];
  let groundingFailed = false;

  function finish(
    text: string,
    mode: Draft['mode'],
    degradedReason: DegradedReason | null,
    clarification: Clarification | null,
  ) {
    signal.throwIfAborted();
    const entries = mode === 'blocked' ? [] : runner.entries;
    const focus = updateFocus(initialFocus, entries, message, locationChoice);
    const reply = normalizeReply(text) || redirect;
    const draft: Draft = {
      mode,
      degradedReason,
      reply: { text: reply },
      clarification,
      interpretation: { location: focus.location, when: focus.when, unit },
      cards: clarification ? [] : buildCards(entries, unit),
      sources: buildSources(entries),
      toolsUsed: entries.map(reportTool),
      suggestions: [],
      grounding,
      usage: {
        iterations,
        toolCalls: entries.length,
        inputTokens,
        outputTokens,
        latencyMs: Math.round(performance.now() - started),
      },
      generatedAt: deps.now().toISOString(),
    };
    draft.suggestions = buildSuggestions(draft, focus, session.focus);
    return { draft, focus, timings: { llmMs, toolsMs: runner.totalMs, verifyMs }, rejectedClaims };
  }
  async function degraded(reason: DegradedReason) {
    signal.throwIfAborted();
    if (!config.AI_FALLBACK_ENABLED && config.AI_ENABLED !== false)
      throw reason === 'deadline' ? llmTimeout() : llmBadResponse();
    grounding =
      reason === 'grounding_failed' ? { ...grounding, status: 'unverified' } : noGrounding;
    let output: Awaited<ReturnType<typeof runFallback>>;
    try {
      output = await runFallback({
        message: locationChoice ? (session.turns.at(-1)?.userText ?? message) : message,
        focus: initialFocus,
        selectedLocation: selected,
        degradedReason: reason,
        choice: locationChoice,
        entries: runner.entries,
        execute: (name, args) => runner.execute(name, args, deadline),
        signal: deadline,
      });
    } catch (error) {
      if (!deadline.aborted || signal.aborted) throw error;
      output = {
        text: 'Weather data is taking too long. Please try again in a moment.',
        clarification: null,
      };
    }
    return finish(output.text, 'fallback', reason, output.clarification);
  }
  if (config.AI_ENABLED === false) return degraded('ai_unavailable');
  const fixed = fixedReply(message);
  if (fixed) return finish(fixed, 'ai', null, null);
  if (!locationChoice && comparison && comparison.places.length < 2)
    return finish('Which places should I compare?', 'ai', null, null);
  if (trip?.venue) return finish(venueScopeReply, 'ai', null, null);
  if (trip?.unsupportedDays)
    return finish(
      'Forecasts cover up to seven local days. Choose a shorter trip within the forecast window.',
      'ai',
      null,
      null,
    );
  if (trip?.location.kind === 'none')
    return finish('Which destination are you planning for?', 'ai', null, null);
  onEvent({ type: 'status', data: { phase: 'thinking', label: 'Thinking' } });
  try {
    if (!provider.isConfigured()) throw llmUnavailable();

    let localClockLine: string | undefined;
    if (selected) {
      try {
        const clock = selected.timezone
          ? clockInTimeZone(instant, selected.timezone)
          : await getLocalClock(selected.latitude, selected.longitude, () => instant, {
              cachedOnly: true,
            });
        if (clock) localClockLine = clock.localDate + ' ' + clock.localTime + ' ' + clock.timezone;
      } catch {
        /* The clock is optional for the prompt. */
      }
    }
    const systemInstruction = buildSystemPrompt({
      unit,
      nowUtc: instant.toISOString(),
      selectedLocationLabel: selectedSummary?.displayName.text,
      localClockLine,
      focus: initialFocus,
    });
    const conversation = buildHistory(session.turns, config.AI_HISTORY_TURNS);
    const picked = locationChoice
      ? '[Server-confirmed choice DATA: ' +
        JSON.stringify({
          place: locationChoice.displayName,
          latitude: locationChoice.latitude,
          longitude: locationChoice.longitude,
        }) +
        ']\n'
      : '';
    conversation.push({ role: 'user', text: picked + message });
    const declarations = tools.list();
    const scopedName =
      comparison && comparison.places.length >= 2
        ? 'compareDestinations'
        : trip
          ? 'generateTravelRecommendations'
          : undefined;
    const scopedDeclaration = declarations.find((tool) => tool.name === scopedName);
    const completedScoped = () =>
      runner.entries.some(
        ({ name }) => name === 'compareDestinations' || name === 'generateTravelRecommendations',
      );
    // A later dashboard summary can reuse the provider/tool loop with its own prompt and output contract.
    async function generate(toolMode: 'auto' | 'none' | 'any') {
      iterations++;
      const at = performance.now();
      try {
        const answer = await untilAbort(
          () =>
            provider.generate({
              systemInstruction,
              messages: [...conversation],
              tools: scopedDeclaration ? [scopedDeclaration] : declarations,
              toolMode,
              signal: aiDeadline,
            }),
          aiDeadline,
        );
        if (answer.usage) {
          inputTokens = (inputTokens ?? 0) + answer.usage.inputTokens;
          outputTokens = (outputTokens ?? 0) + answer.usage.outputTokens;
        }
        return answer;
      } finally {
        llmMs += Math.round(performance.now() - at);
      }
    }
    let nudged = false;
    async function candidate(toolMode: 'auto' | 'none' | 'any'): Promise<LlmResponse> {
      try {
        const response = await generate(toolMode);
        if (response.finishReason === 'blocked')
          throw new AppError('AI_BLOCKED', 'The AI provider could not answer this request.');
        if (
          response.finishReason === 'error' ||
          (!response.text?.trim() && !response.toolCalls.length)
        )
          throw llmBadResponse();
        return response;
      } catch (error) {
        if (
          !nudged &&
          error instanceof AppError &&
          error.code === 'AI_BAD_RESPONSE' &&
          !aiDeadline.aborted
        ) {
          nudged = true;
          conversation.push({
            role: 'user',
            text: 'Return a short answer grounded in this turn, or call the needed read-only tool.',
          });
          return candidate(toolMode);
        }
        throw error;
      }
    }
    async function handleCalls(answer: LlmResponse) {
      if (answer.toolCalls.length > 24) throw llmBadResponse();
      const calls = answer.toolCalls;
      if (scopedDeclaration && (calls.length !== 1 || calls[0].name !== scopedName))
        throw llmBadResponse();
      conversation.push({
        role: 'assistant',
        text: answer.text ?? undefined,
        toolCalls: calls,
        providerData: answer.providerData,
      });
      // Execute admitted unique work in parallel. The registry's budget object is shared throughout.
      const outcomes = await runner.executeCalls(calls, aiDeadline);
      conversation.push(
        ...calls.map((call, index): LlmMessage => ({
          role: 'tool',
          toolCallId: call.id,
          name: call.name,
          result:
            outcomes[index]?.result ?? fail('TOOL_BUDGET_EXCEEDED', 'No tool budget remaining.'),
        })),
      );
    }
    async function finalAnswer() {
      conversation.push({
        role: 'user',
        text: 'Answer briefly using the retrieved data and describe any gaps. Make no more tool calls.',
      });
      const result = await candidate('none');
      if (result.toolCalls.length || !result.text) throw llmBadResponse();
      return result.text;
    }
    let raw: string | undefined;
    for (let round = 0; round < config.AI_MAX_ITERATIONS && runner.available > 0; round++) {
      const completed = completedScoped();
      const answer = await candidate(completed ? 'none' : scopedDeclaration ? 'any' : 'auto');
      if (completed && answer.toolCalls.length) throw llmBadResponse();
      if (!completed && scopedDeclaration && !answer.toolCalls.length) throw llmBadResponse();
      if (!answer.toolCalls.length) {
        raw = answer.text ?? undefined;
        break;
      }
      await handleCalls(answer);
      const clarification = getClarification(runner.entries);
      if (clarification) return finish(clarificationText(clarification), 'ai', null, clarification);
    }
    raw ??= await finalAnswer();
    function check(value: string) {
      const normalized = normalizeReply(value);
      const secret = env.GEMINI_API_KEY;
      const echo = STATIC_POLICY.split('\n').some((part) => normalized.includes(part.slice(0, 75)));
      if (!normalized || echo || (secret && normalized.includes(secret))) throw llmBadResponse();
      if (!config.AI_GROUNDING_ENABLED) {
        grounding = { ...noGrounding, status: 'skipped' };
        return { normalized, passed: true };
      }
      const at = performance.now();
      const weatherEntries = runner.entries.filter((entry) => entry.name !== 'resolveLocation');
      const facts = buildFactIndex(
        weatherEntries.map(({ result }) => result),
        weatherEntries.length > 0,
      );
      const verification = verifyAnswer(normalized, facts, { unit });
      const ranking = rankingViolations(normalized, weatherEntries);
      const travel = weatherEntries.find(
        (entry) => entry.name === 'generateTravelRecommendations' && entry.result.ok,
      );
      if (travel?.result.ok) {
        const packing = object(object(travel.result.data).packing);
        const labels = Object.values(packing).flatMap((value) =>
          Array.isArray(value) ? value.flatMap((item) => string(item) ?? []) : [],
        );
        const place = travel.result.meta.location;
        ranking.push(
          ...unlistedPacking(normalized, labels),
          ...namedVenues(
            normalized,
            [place?.name.text, place?.admin1?.text].flatMap((value) => value ?? []),
          ),
        );
      }
      grounding = {
        status: ranking.length ? 'unverified' : verification.status,
        claimsChecked: verification.claimsChecked + ranking.length,
        ungroundedCount: verification.ungrounded.length + ranking.length,
      };
      verifyMs += Math.round(performance.now() - at);
      rejectedClaims = [...ranking, ...verification.ungrounded.map((claim) => claim.raw)].slice(
        0,
        12,
      );
      if (env.LLM_DEBUG_LOG && rejectedClaims.length)
        logger.debug({ count: rejectedClaims.length }, 'Rejected numeric claims');
      return {
        normalized,
        passed:
          !ranking.length && verification.status !== 'unverified' && !verification.unitMismatch,
      };
    }
    onEvent({ type: 'status', data: { phase: 'verifying', label: 'Checking the answer' } });
    let checked = check(raw);
    if (!checked.passed) {
      groundingFailed = true;
      conversation.push(
        { role: 'assistant', text: checked.normalized },
        {
          role: 'user',
          text:
            'Correct these unsupported figures using only this turn’s tool data and ' +
            unit +
            '. Do not mention this correction. Unsupported claims (data): ' +
            JSON.stringify(rejectedClaims),
        },
      );
      const canCall = runner.available > 0 && !completedScoped();
      const correction = await candidate(
        canCall ? (runner.entries.length ? 'auto' : 'any') : 'none',
      );
      if (canCall && correction.toolCalls.length) {
        await handleCalls(correction);
        const clarification = getClarification(runner.entries);
        if (clarification) {
          grounding = noGrounding;
          return finish(clarificationText(clarification), 'ai', null, clarification);
        }
        checked = check(await finalAnswer());
      } else {
        if (correction.toolCalls.length || !correction.text) throw llmBadResponse();
        checked = check(correction.text);
      }
      if (!checked.passed) return await degraded('grounding_failed');
    }
    return finish(checked.normalized, 'ai', null, null);
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    if (error instanceof AppError && error.code === 'AI_BLOCKED') {
      grounding = noGrounding;
      return finish('I can’t help with that request. ' + redirect, 'blocked', null, null);
    }
    if (aiDeadline.aborted) return degraded('deadline');
    const reason = error instanceof AppError ? providerReasons[error.code] : undefined;
    if ((reason || groundingFailed) && config.AI_FALLBACK_ENABLED)
      return degraded(groundingFailed ? 'grounding_failed' : (reason ?? 'ai_bad_response'));
    throw error;
  }
}
