import { z } from 'zod';

import { ApiError, type ApiErrorBody, type ApiSuccess } from '@/types/api';
import { isAborted } from '@/lib/errors';
import { apiUrl, backendWarmup, ensureBackendReady } from '@/lib/backend-warmup';
export { apiUrl };

const apiErrorBody = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
  requestId: z.string().optional(),
  retryAfterSeconds: z.number().nonnegative().optional(),
}) satisfies z.ZodType<ApiErrorBody>;

const errorEnvelope = z.object({
  success: z.literal(false),
  error: apiErrorBody,
  requestId: z.string().optional(),
  retryAfterSeconds: z.number().nonnegative().optional(),
});

function readRetryAfter(header: string | null) {
  if (!header) return undefined;
  const seconds = /^\d+(?:\.\d+)?$/.test(header)
    ? Number(header)
    : (Date.parse(header) - Date.now()) / 1000;
  return Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : undefined;
}

const requestTimeoutMs = 15_000;

export async function readApiJson(response: Response, signal: AbortSignal): Promise<unknown> {
  return response.json().catch((error: unknown) => {
    if (error instanceof SyntaxError && !signal.aborted) return undefined;
    throw error;
  });
}

export function readApiError(
  response: Response,
  body: unknown,
  fallback = 'Unexpected response from server',
) {
  const failed = errorEnvelope.safeParse(body);
  const error = failed.success ? failed.data.error : undefined;
  const requestId =
    (failed.success ? failed.data.requestId : undefined) ??
    error?.requestId ??
    response.headers?.get('X-Request-Id') ??
    undefined;
  const retryAfterSeconds =
    readRetryAfter(response.headers?.get('Retry-After') ?? null) ??
    (failed.success ? failed.data.retryAfterSeconds : undefined) ??
    error?.retryAfterSeconds ??
    z.object({ retryAfterSeconds: z.number().nonnegative() }).safeParse(error?.details).data
      ?.retryAfterSeconds;
  return new ApiError(
    { ...(error ?? { code: 'INVALID_RESPONSE', message: fallback }), requestId, retryAfterSeconds },
    response.status,
  );
}

export async function requestApi<T>(
  path: string,
  read: (response: Response, signal: AbortSignal) => Promise<T>,
  signal: AbortSignal | undefined,
  init: Omit<RequestInit, 'signal'> | undefined,
  timeoutMs = requestTimeoutMs,
) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const warmup = ensureBackendReady({ signal });
    if (warmup) await warmup;
    signal?.throwIfAborted();
    timer = setTimeout(cancel, timeoutMs);
    const response = await fetch(`${apiUrl}${path}`, { ...init, signal: controller.signal });
    const result = await read(response, controller.signal);
    controller.signal.throwIfAborted();
    if (response.ok) backendWarmup.succeeded();
    return result;
  } catch (error) {
    if (signal?.aborted || (isAborted(error) && !controller.signal.aborted))
      throw new ApiError({ code: 'ABORTED', message: 'Request canceled' });
    if (controller.signal.aborted)
      throw new ApiError({ code: 'TIMEOUT', message: 'Request timed out' });
    if (error instanceof ApiError) throw error;
    throw new ApiError({ code: 'NETWORK_ERROR', message: "Can't reach WeatherWise" });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export function apiFetch<T>(
  path: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
  init?: Omit<RequestInit, 'signal'>,
  timeoutMs?: number,
) {
  return requestApi(
    path,
    async (response, requestSignal) => {
      const body = await readApiJson(response, requestSignal);
      const success = z.object({ success: z.literal(true), data: schema }) satisfies z.ZodType<
        ApiSuccess<T>
      >;
      const result = success.safeParse(body);
      if (result.success && response.ok) return result.data.data;
      throw readApiError(response, body);
    },
    signal,
    init,
    timeoutMs,
  );
}
