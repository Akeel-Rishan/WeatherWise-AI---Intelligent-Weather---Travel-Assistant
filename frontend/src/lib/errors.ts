import { ApiError } from '@/types/api';

const copy = {
  offline: ["You're offline", 'Check your internet connection and try again.'],
  network: [
    "Can't reach WeatherWise",
    "The server isn't responding. Check your connection and try again.",
  ],
  timeout: ['That took too long', 'The weather service is slow right now. Please try again.'],
  'rate-limited': ['Too many requests', 'Please wait a moment and try again.'],
  upstream: [
    'Weather provider unavailable',
    "Our weather source isn't responding right now. Saved data will be used when available.",
  ],
  validation: ["That request couldn't be completed", 'Check your selection and try again.'],
  'not-found': ['Not found', "We couldn't find what you requested."],
  parse: ['Unexpected response', "We received data we couldn't read. Please try again."],
  unknown: ['Something went wrong', 'Please try again.'],
  ignore: ['', ''],
} as const;

export type AppErrorView = {
  kind: keyof typeof copy;
  title: string;
  message: string;
  retryable: boolean;
  retryAfterSeconds?: number;
  retryAt?: number;
  requestId?: string;
  status?: number;
};

export function errorView(
  kind: AppErrorView['kind'],
  overrides?: Partial<Omit<AppErrorView, 'kind'>>,
): AppErrorView {
  const [title, message] = copy[kind];
  return {
    kind,
    title,
    message,
    retryable: !['validation', 'not-found', 'offline', 'ignore'].includes(kind),
    ...overrides,
  };
}

export function isAborted(error: unknown) {
  return (
    (error instanceof ApiError && error.code === 'ABORTED') ||
    ((error instanceof Error || error instanceof DOMException) && error.name === 'AbortError')
  );
}

function safeValidationMessage(message: string) {
  const text = message.trim();
  if (!text || text.length > 220 || /[<>\[\]{}\p{Cc}]/u.test(text)) return undefined;
  if (
    /zod|invalid[_ ]type|validation failed|invalid (?:request|query)|^expected\b|\bpath\b|\w+\.\w+\.\w+/iu.test(
      text,
    )
  )
    return undefined;
  return text;
}

function validationDetail(details: unknown) {
  if (!Array.isArray(details)) return;
  for (const item of details as unknown[]) {
    if (item && typeof item === 'object' && 'message' in item && typeof item.message === 'string') {
      const safe = safeValidationMessage(item.message);
      if (safe) return safe;
    }
  }
}

export function normalizeError(error: unknown, isOnline = true): AppErrorView {
  if (isAborted(error)) return errorView('ignore');
  if (!isOnline) return errorView('offline');
  if (!(error instanceof ApiError)) return errorView('unknown');
  const { status, code, requestId } = error;
  const metadata = { status, requestId };
  if (status === 409 && /previous message/i.test(error.message))
    return errorView('unknown', {
      ...metadata,
      title: "I'm still working on your previous message.",
      message: '',
      retryable: true,
    });
  if (status === 503 && /assistant is busy/i.test(error.message))
    return errorView('upstream', {
      ...metadata,
      title: 'The assistant is busy.',
      message: 'Try again in a moment.',
    });
  if (status === 429 || code === 'RATE_LIMITED' || code === 'RATE_LIMIT_EXCEEDED') {
    const seconds = error.retryAfterSeconds ?? 15;
    const daily =
      error.message ===
      'The assistant has reached its daily limit. Weather data is still available.';
    return errorView('rate-limited', {
      ...metadata,
      retryAfterSeconds: seconds,
      retryAt: error.receivedAt + seconds * 1000,
      ...(daily ? { title: 'The assistant has reached its daily limit.' } : {}),
      message: daily
        ? 'Weather data is still available. Try the assistant again after midnight UTC.'
        : seconds
          ? `Please wait ${seconds} ${seconds === 1 ? 'second' : 'seconds'} and try again.`
          : 'Please try again.',
    });
  }
  if (status === 400 || code === 'VALIDATION_ERROR') {
    const message = safeValidationMessage(error.message) ?? validationDetail(error.details);
    return errorView('validation', { ...metadata, ...(message ? { message } : {}) });
  }
  if (status === 404 || code === 'NOT_FOUND') return errorView('not-found', metadata);
  if (code === 'NETWORK_ERROR') return errorView('network', { status });
  if (code === 'TIMEOUT') return errorView('timeout', metadata);
  if ((status !== undefined && status >= 500) || code === 'UPSTREAM_ERROR')
    return errorView('upstream', metadata);
  if (code === 'INVALID_RESPONSE') return errorView('parse', metadata);
  return errorView('unknown', { ...metadata, retryable: status === undefined || status >= 500 });
}
