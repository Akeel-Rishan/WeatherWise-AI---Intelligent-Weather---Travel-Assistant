import { z } from 'zod';

import { ApiError, type ApiErrorBody, type ApiSuccess } from '@/types/api';
import { isAborted } from '@/lib/errors';

const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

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

export async function apiFetch<T>(
  path: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
  init?: Omit<RequestInit, 'signal'>,
) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, requestTimeoutMs);
  try {
    signal?.throwIfAborted();
    const response = await fetch(`${apiUrl}${path}`, { ...init, signal: controller.signal });
    const body: unknown = await response.json().catch((error: unknown) => {
      if (error instanceof SyntaxError && !controller.signal.aborted) return undefined;
      throw error;
    });
    controller.signal.throwIfAborted();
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
      error?.retryAfterSeconds;
    if (error) throw new ApiError({ ...error, requestId, retryAfterSeconds }, response.status);

    const success = z.object({ success: z.literal(true), data: schema }) satisfies z.ZodType<
      ApiSuccess<T>
    >;
    const result = success.safeParse(body);
    if (result.success && response.ok) return result.data.data;
    throw new ApiError(
      {
        code: 'INVALID_RESPONSE',
        message: 'Unexpected response from server',
        requestId,
        retryAfterSeconds,
      },
      response.status,
    );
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
