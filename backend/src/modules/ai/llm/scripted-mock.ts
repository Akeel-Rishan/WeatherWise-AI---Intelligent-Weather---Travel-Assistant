import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { AppError } from '../../../utils/AppError.js';
import { isTestEnv } from '../../../lib/test-env.js';
import { mockMode } from '../../../lib/test-llm-mode.js';
import { llmTimeout, llmUnavailable } from './errors.js';
import { createMockProvider } from './mock.provider.js';
import type { LlmRequest, LlmResponse } from './types.js';

const step = z.union([
  z.strictObject({ tool: z.string().min(1), args: z.record(z.string(), z.unknown()) }),
  z.strictObject({ say: z.string().min(1) }),
]);
const script = z
  .array(z.strictObject({ id: z.string(), match: z.string(), steps: z.array(step).min(1) }))
  .min(1);
type Mode = z.infer<typeof mockMode>;
const reply = (text: string | null): LlmResponse => ({ text, toolCalls: [], finishReason: 'stop' });

export function loadMockRules(value: unknown) {
  return script.parse(value).map((rule) => {
    for (const item of rule.steps) {
      if ('say' in item && /\d+(?:\.\d+)?\s*(?:°[CF]?|%|km\/h|mm\b|hPa\b|\/100)/i.test(item.say)) {
        throw new Error('Scripted mock templates require tool paths for measurements.');
      }
    }
    return { ...rule, pattern: new RegExp(rule.match, 'iu') };
  });
}

function atPath(value: unknown, path: string) {
  return path.split('.').reduce<unknown>((entry, segment) => {
    if (!entry || typeof entry !== 'object' || !Object.hasOwn(entry, segment)) return undefined;
    return (entry as Record<string, unknown>)[segment];
  }, value);
}

function render(template: string, context: Record<string, unknown>) {
  return template.replace(/{{([\w.]+)}}/g, (_, path: string) => {
    const value = atPath(context, path);
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  });
}

function renderArgs(value: unknown, context: Record<string, unknown>): unknown {
  if (typeof value === 'string') {
    const path = /^{{([\w.]+)}}$/.exec(value)?.[1];
    return path ? atPath(context, path) : render(value, context);
  }
  if (Array.isArray(value)) return value.map((item) => renderArgs(item, context));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, renderArgs(item, context)]),
    );
  }
  return value;
}

export function createScriptedMock(
  rules: ReturnType<typeof loadMockRules>,
  mode: (userText: string) => Promise<Mode> = async () => ({ mode: 'script' }),
) {
  return createMockProvider(async (request: LlmRequest) => {
    const lastUser = request.messages.map(({ role }) => role).lastIndexOf('user');
    const user = request.messages[lastUser];
    const text = user?.role === 'user' ? user.text : '';
    const control = await mode(text);
    if (control.mode === 'unavailable') throw llmUnavailable();
    if (control.mode === 'rate_limited')
      throw new AppError('AI_RATE_LIMITED', 'Mock provider rate limited.', {
        retryAfterSeconds: 5,
      });
    if (control.mode === 'bad_response') return reply(null);
    if (control.mode === 'timeout') {
      await delay(25, undefined, { signal: request.signal });
      throw llmTimeout();
    }
    if (control.mode === 'slow')
      await delay(control.ms ?? 700, undefined, { signal: request.signal });
    if (control.mode === 'ungrounded') return reply('The temperature is 123°C.');

    const turn = request.messages.slice(lastUser + 1);
    const results = turn.filter(({ role }) => role === 'tool');
    const result = results.at(-1);
    const toolCount = results.length;
    for (const rule of rules) {
      const match = rule.pattern.exec(text);
      if (!match) continue;
      const item = rule.steps[Math.min(toolCount, rule.steps.length - 1)];
      const context = { match, result: result?.role === 'tool' ? result.result : undefined };
      if ('say' in item) return reply(render(item.say, context));
      if (!request.tools?.some(({ name }) => name === item.tool)) return reply(null);
      return {
        text: null,
        finishReason: 'tool_calls',
        toolCalls: [
          {
            id: 'fixture-' + rule.id + '-' + toolCount,
            name: item.tool,
            args: renderArgs(item.args, context),
          },
        ],
      };
    }
    return reply(null);
  }, false);
}

export function scriptedMockFromEnv(env: NodeJS.ProcessEnv = process.env) {
  if (!isTestEnv(env) || !env.LLM_MOCK_SCRIPT) return undefined;
  const control = env.E2E_CONTROL_URL ? new URL(env.E2E_CONTROL_URL) : undefined;
  if (
    control &&
    (control.protocol !== 'http:' ||
      control.hostname !== '127.0.0.1' ||
      control.username ||
      control.password)
  ) {
    throw new Error('E2E_CONTROL_URL must use the HTTP loopback interface.');
  }
  let rules;
  try {
    rules = loadMockRules(JSON.parse(readFileSync(env.LLM_MOCK_SCRIPT, 'utf8')));
  } catch (error) {
    throw new Error('Unable to load LLM_MOCK_SCRIPT. Check the JSON rules and templates.', {
      cause: error,
    });
  }
  return createScriptedMock(rules, async (userText) => {
    if (!control) return { mode: 'script' };
    try {
      const endpoint = new URL('/llm', control);
      endpoint.searchParams.set('turn', createHash('sha256').update(userText).digest('hex'));
      const response = await fetch(endpoint, {
        signal: AbortSignal.timeout(300),
        redirect: 'error',
      });
      return mockMode.parse(await response.json());
    } catch {
      return { mode: 'script' };
    }
  });
}
