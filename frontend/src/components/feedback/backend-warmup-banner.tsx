'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { backendWarmup, type WarmupState } from '@/lib/backend-warmup';
import { useAnnounce } from './live-region';

const waking = 'Waking up the server.';
const waiting = 'The server is taking too long to start.';
const ready = 'Server is ready.';

export function BackendWarmupBanner({ preview }: { preview?: WarmupState } = {}) {
  const live = useSyncExternalStore(
    backendWarmup.subscribe,
    backendWarmup.snapshot,
    backendWarmup.serverSnapshot,
  );
  const state = preview ?? live;
  const online = useOnlineStatus();
  const client = useQueryClient();
  const announce = useAnnounce();
  const noticed = useRef(false);
  const [elapsed, setElapsed] = useState({ since: 0, ms: 0 });
  const [showReady, setShowReady] = useState(false);

  useEffect(() => {
    if (preview || state.status !== 'warming' || !online) return;
    const update = () => {
      setElapsed({ since: state.since, ms: Math.max(2500, Date.now() - state.since) });
      if (!noticed.current) {
        noticed.current = true;
        announce(waking);
      }
    };
    const show = setTimeout(update, Math.max(0, state.since + 2500 - Date.now()));
    const tick = setInterval(update, 5000);
    return () => {
      clearTimeout(show);
      clearInterval(tick);
    };
  }, [announce, online, preview, state]);

  useEffect(() => {
    if (preview || !online) return;
    if (state.status === 'failed') announce(waiting);
    if (state.status !== 'ready' || !noticed.current) return;
    noticed.current = false;
    announce(ready);
    const reveal = setTimeout(() => setShowReady(true), 0);
    const hide = setTimeout(() => setShowReady(false), 1800);
    return () => {
      clearTimeout(reveal);
      clearTimeout(hide);
    };
  }, [announce, online, preview, state.status]);

  const shown =
    state.status === 'failed' ||
    (state.status === 'warming' &&
      (Boolean(preview) || (elapsed.since === state.since && elapsed.ms >= 2500))) ||
    (state.status === 'ready' && (showReady || Boolean(preview)));
  if (!shown || !online) return null;

  return (
    <section
      aria-label="Server startup"
      className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-3 px-4 py-2 text-sm md:px-6 xl:px-8"
    >
      {state.status === 'warming' ? (
        <p>
          <strong>{waking}</strong> The free hosting plan puts it to sleep when idle. This can take
          up to a minute.{' '}
          <span aria-hidden="true">({preview ? 5 : Math.floor(elapsed.ms / 1000)}s)</span>
        </p>
      ) : state.status === 'failed' ? (
        <>
          <p>{waiting}</p>
          <button
            type="button"
            className="min-h-11 rounded-md border px-3"
            onClick={() => {
              void backendWarmup.retry().then(() =>
                client.refetchQueries({
                  type: 'active',
                  predicate: (query) => query.state.status === 'error',
                }),
              );
            }}
          >
            Retry server connection
          </button>
        </>
      ) : (
        <p>{ready}</p>
      )}
    </section>
  );
}
