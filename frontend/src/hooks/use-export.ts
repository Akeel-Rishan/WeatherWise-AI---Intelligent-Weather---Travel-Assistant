'use client';

import { createElement, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useAnnounce } from '@/components/feedback/live-region';
import { RetryButton } from '@/components/feedback/retry-button';
import { downloadExport } from '@/lib/api/export';
import { saveBlob } from '@/lib/download/download-blob';
import { isAborted, normalizeError } from '@/lib/errors';
import { mayRefetchWeather } from '@/lib/query-client';
import { ApiError } from '@/types/api';

type ExportStatus = 'idle' | 'preparing' | 'success' | 'error';

export function useExport(onRefreshRecord?: () => void) {
  const [status, setStatus] = useState<ExportStatus>('idle');
  const active = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const cooldown = useRef<unknown>(null);
  const cooldownNotice = useRef<string | number | null>(null);
  const announce = useAnnounce();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.abort();
      active.current = null;
      if (cooldownNotice.current !== null) toast.dismiss(cooldownNotice.current);
    };
  }, []);

  async function start(url: string) {
    if (
      !mounted.current ||
      active.current ||
      !navigator.onLine ||
      !mayRefetchWeather(cooldown.current)
    )
      return;
    const controller = new AbortController();
    if (cooldownNotice.current !== null) {
      toast.dismiss(cooldownNotice.current);
      cooldownNotice.current = null;
    }
    active.current = controller;
    setStatus('preparing');
    announce('Preparing export');
    try {
      const { blob, filename, size } = await downloadExport(url, { signal: controller.signal });
      if (controller.signal.aborted) return;
      saveBlob(blob, filename);
      cooldown.current = null;
      setStatus('success');
      announce('Download started');
      toast.success(`Downloaded ${filename}`, {
        description: size < 1024 ? `${size} B` : `${Math.round(size / 1024)} KB`,
      });
    } catch (error) {
      if (controller.signal.aborted || isAborted(error)) return;
      setStatus('error');
      cooldown.current = error;
      const view = normalizeError(error);
      const retry = () => void start(url);
      if (error instanceof ApiError && error.status === 409) {
        toast.error(error.message, {
          action: onRefreshRecord
            ? { label: 'Refresh record', onClick: onRefreshRecord }
            : { label: 'Retry', onClick: retry },
        });
      } else if (view.kind === 'rate-limited') {
        cooldownNotice.current = toast.error(view.title, {
          description: view.message,
          duration: Infinity,
          closeButton: true,
          action: createElement(RetryButton, {
            retryAt: view.retryAt,
            retryAfterSeconds: view.retryAfterSeconds,
            onRetry: retry,
          }),
        });
      } else {
        toast.error(view.title, {
          description: view.message,
          action: { label: 'Retry', onClick: retry },
        });
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return { start, status, preparing: status === 'preparing' };
}
