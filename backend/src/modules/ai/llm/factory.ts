import { env } from '../../../config/env.js';
import { llmUnavailable } from './errors.js';
import { createGeminiProvider } from './gemini.provider.js';
import { createDemoProvider } from './mock.provider.js';
import { scriptedMockFromEnv } from './scripted-mock.js';
import type { LlmProvider } from './types.js';

export function makeLlmProvider(
  config: Pick<
    typeof env,
    | 'LLM_PROVIDER'
    | 'GEMINI_API_KEY'
    | 'LLM_MODEL'
    | 'LLM_TIMEOUT_MS'
    | 'LLM_MAX_RETRIES'
    | 'LLM_TEMPERATURE'
    | 'LLM_MAX_OUTPUT_TOKENS'
    | 'LLM_DEBUG_LOG'
  > &
    Partial<Pick<typeof env, 'AI_ENABLED'>>,
): LlmProvider {
  if (config.AI_ENABLED !== false && config.LLM_PROVIDER === 'mock')
    return scriptedMockFromEnv() ?? createDemoProvider();
  if (config.AI_ENABLED === false || !config.GEMINI_API_KEY || !config.LLM_MODEL)
    return {
      name: config.AI_ENABLED === false ? 'disabled-by-config' : 'unconfigured',
      model: null,
      isConfigured: () => false,
      async generate() {
        throw llmUnavailable();
      },
    };
  return createGeminiProvider({
    key: config.GEMINI_API_KEY,
    model: config.LLM_MODEL,
    timeoutMs: config.LLM_TIMEOUT_MS,
    retries: config.LLM_MAX_RETRIES,
    temperature: config.LLM_TEMPERATURE,
    maxOutputTokens: config.LLM_MAX_OUTPUT_TOKENS,
    debug: config.LLM_DEBUG_LOG,
  });
}

let singleton: LlmProvider | undefined;
export function getLlmProvider() {
  return (singleton ??= makeLlmProvider(env));
}
