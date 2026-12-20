import { z } from 'zod';
import { AppError } from '../../../utils/AppError.js';

const providerError = z.object({
  error: z.object({
    details: z
      .array(z.object({ reason: z.string().optional(), retryDelay: z.string().optional() }))
      .optional(),
  }),
});
const unavailable = () => new AppError('AI_UNAVAILABLE', 'The AI provider is unavailable.');
export const llmTimeout = () =>
  new AppError('AI_TIMEOUT', 'The AI provider did not respond in time.');
export const llmBadResponse = () =>
  new AppError('AI_BAD_RESPONSE', 'The AI provider returned an invalid response.');
export const llmBlocked = () =>
  new AppError('AI_BLOCKED', 'The AI provider could not answer this request.');
export const llmUnavailable = unavailable;

function retrySeconds(value?: string | null) {
  if (!value) return undefined;
  const seconds = Number(value);
  const result = Number.isFinite(seconds) ? seconds : (Date.parse(value) - Date.now()) / 1000;
  return Number.isFinite(result) && result >= 0 ? Math.ceil(result) : undefined;
}

export function mapProviderError(error: unknown, retryAfter?: string | null) {
  if (error instanceof AppError) return { error, retry: false, auth: false };
  const status =
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number'
      ? error.status
      : undefined;
  let payload: unknown;
  if (error instanceof Error && status !== undefined) {
    try {
      payload = JSON.parse(error.message);
    } catch {
      /* SDK errors need not contain a JSON body. */
    }
  }
  const parsed = providerError.safeParse(payload);
  const details = parsed.data?.error.details ?? [];
  const auth =
    status === 401 ||
    status === 403 ||
    details.some(({ reason }) => reason === 'API_KEY_INVALID' || reason?.startsWith('API_KEY_'));
  if (auth) return { error: unavailable(), retry: false, auth, status };
  if (status === 429) {
    const bodyDelay = details.find(({ retryDelay }) =>
      /^\d+(?:\.\d+)?s$/.test(retryDelay ?? ''),
    )?.retryDelay;
    const delay = retrySeconds(retryAfter) ?? retrySeconds(bodyDelay?.slice(0, -1));
    return {
      error: new AppError(
        'AI_RATE_LIMITED',
        'The AI provider is rate limited. Try again later.',
        delay === undefined ? undefined : { retryAfterSeconds: delay },
      ),
      retry: delay !== undefined,
      delay,
      auth,
    };
  }
  if (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
    return { error: llmTimeout(), retry: false, auth };
  }
  if (error instanceof SyntaxError) return { error: llmBadResponse(), retry: false, auth };
  return {
    error: unavailable(),
    retry: status === undefined ? error instanceof TypeError : status >= 500,
    auth,
  };
}
