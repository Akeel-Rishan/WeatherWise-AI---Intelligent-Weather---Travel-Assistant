import type { z } from 'zod';

import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import type { RequestScheduler } from './rate-limiter.js';

const MAX_RESPONSE_BYTES = 1_048_576;
const RETRY_DELAY_MS = 200;
const MAX_RETRY_DELAY_MS = 1_000;

type FetchOptions<T> = {
  schema: z.ZodType<T>;
  timeoutMs?: number;
  userAgent?: string;
  acceptedStatuses?: readonly number[];
  schedule?: RequestScheduler;
  onAttempt?: () => void;
};

class RetryableFailure extends Error {
  constructor(readonly delayMs = RETRY_DELAY_MS) {
    super('Retryable upstream failure.');
  }
}

function retryDelay(header: string | null): number {
  if (!header) return RETRY_DELAY_MS;
  const seconds = Number(header);
  const requested = Number.isFinite(seconds) ? seconds * 1_000 : Date.parse(header) - Date.now();
  return Number.isFinite(requested) ? Math.max(RETRY_DELAY_MS, requested) : RETRY_DELAY_MS;
}

async function readBoundedText(response: Response): Promise<string> {
  if (Number(response.headers.get('content-length')) > MAX_RESPONSE_BYTES) {
    await response.body?.cancel();
    throw AppError.upstream('The upstream response exceeded the size limit.');
  }
  if (!response.body) return '';

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw AppError.upstream('The upstream response exceeded the size limit.');
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

async function fetchAttempt<T>(url: URL | string, options: FetchOptions<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? env.UPSTREAM_TIMEOUT_MS);

  let text: string;
  try {
    options.onAttempt?.();
    const headers = new Headers({ Accept: 'application/json' });
    if (options.userAgent) headers.set('User-Agent', options.userAgent);
    const response = await fetch(url, { signal: controller.signal, headers, redirect: 'error' });

    if (!response.ok && !options.acceptedStatuses?.includes(response.status)) {
      await response.body?.cancel();
      if (response.status === 429 || response.status >= 500) {
        throw new RetryableFailure(retryDelay(response.headers.get('retry-after')));
      }
      throw AppError.upstream();
    }
    text = await readBoundedText(response);
  } catch (error) {
    if (controller.signal.aborted) {
      throw new AppError('UPSTREAM_TIMEOUT', 'The upstream service timed out.');
    }
    if (error instanceof AppError || error instanceof RetryableFailure) throw error;
    throw new RetryableFailure();
  } finally {
    clearTimeout(timer);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    throw AppError.upstream('The upstream service returned invalid JSON.');
  }
  const parsed = options.schema.safeParse(payload);
  if (!parsed.success) throw AppError.upstream('The upstream response had an unexpected format.');
  return parsed.data;
}

export async function fetchJson<T>(url: URL | string, options: FetchOptions<T>): Promise<T> {
  const request = () => fetchAttempt(url, options);
  const attempt = () => (options.schedule ? options.schedule(request) : request());
  try {
    return await attempt();
  } catch (error) {
    if (!(error instanceof RetryableFailure)) throw error;
    if (error.delayMs > MAX_RETRY_DELAY_MS) throw AppError.upstream();
    await new Promise<void>((resolve) => setTimeout(resolve, error.delayMs));
    try {
      return await attempt();
    } catch (retryError) {
      if (retryError instanceof RetryableFailure) throw AppError.upstream();
      throw retryError;
    }
  }
}
