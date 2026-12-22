export type WarmupState = {
  status: 'unknown' | 'warming' | 'ready' | 'failed';
  since: number;
};

const idle = 10 * 60_000;
const initial: WarmupState = { status: 'unknown', since: 0 };

export function createBackendWarmup(
  base: string,
  maxMs: number,
  fetchHealth: typeof fetch = (...args) => fetch(...args),
) {
  let state = initial;
  let recent = 0;
  let inflight: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const publish = (status: WarmupState['status']) => {
    if (state.status === status) return;
    state = { status, since: Date.now() };
    for (const listener of listeners) listener();
  };

  async function wake() {
    publish('warming');
    const until = Date.now() + maxMs;
    while (Date.now() < until) {
      const tick = Date.now();
      try {
        const response = await fetchHealth(base + '/api/health', {
          cache: 'no-store',
          credentials: 'omit',
          signal: AbortSignal.timeout(Math.min(6000, until - tick)),
        });
        const status = response.status;
        const json = response.headers.get('content-type')?.includes('application/json');
        void response.body?.cancel().catch(() => undefined);
        if ((status >= 400 && status < 500) || (response.ok && json)) {
          recent = Date.now();
          publish('ready');
          return;
        }
        if (status >= 500 && ![502, 503, 504].includes(status)) break;
      } catch {
        // The hosting proxy can close the connection during wake-up.
      }
      const remaining = until - Date.now();
      if (remaining > 0) {
        await new Promise<void>((resolve) =>
          setTimeout(resolve, Math.min(remaining, Math.max(0, tick + 3000 - Date.now()))),
        );
      }
    }
    publish('failed');
  }

  function ensure({ signal }: { signal?: AbortSignal } = {}) {
    signal?.throwIfAborted();
    if (
      !maxMs ||
      (state.status === 'ready' && Date.now() - recent < idle) ||
      (state.status === 'failed' && Date.now() - state.since < idle)
    )
      return;
    inflight ??= wake().finally(() => {
      inflight = undefined;
    });
    if (!signal) return inflight;
    return new Promise<void>((resolve, reject) => {
      const abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      if (signal.aborted) abort();
      void inflight
        ?.then(resolve, reject)
        .finally(() => signal.removeEventListener('abort', abort));
    });
  }

  return {
    ensure,
    async retry() {
      if (state.status === 'failed') publish('unknown');
      return ensure();
    },
    succeeded() {
      if (!maxMs) return;
      recent = Date.now();
      publish('ready');
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => state,
    serverSnapshot: () => initial,
  };
}

const maxMs = process.env.NEXT_PUBLIC_WARMUP_MAX_MS;
export const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(
  /\/+$/u,
  '',
);
export const backendWarmup = createBackendWarmup(
  apiUrl,
  typeof window === 'undefined' || process.env.NODE_ENV === 'test' ? 0 : Number(maxMs ?? 90_000),
);
export const ensureBackendReady = backendWarmup.ensure;
