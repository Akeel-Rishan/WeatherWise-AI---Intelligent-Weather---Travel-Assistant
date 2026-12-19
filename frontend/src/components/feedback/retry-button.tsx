'use client';

import { LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';

import { useAnnounce } from './live-region';

export function RetryButton({
  onRetry,
  label = 'Retry',
  isRetrying = false,
  retryAfterSeconds,
  retryAt,
}: {
  onRetry: () => void;
  label?: string;
  isRetrying?: boolean;
  retryAfterSeconds?: number;
  retryAt?: number;
}) {
  const [clock, setClock] = useState(() => Date.now());
  const [mountedAt] = useState(clock);
  const announce = useAnnounce();
  const deadline = retryAt ?? mountedAt + (retryAfterSeconds ?? 0) * 1000;
  const remaining = Math.max(0, Math.ceil((deadline - clock) / 1000));

  useEffect(() => {
    if (deadline <= Date.now()) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setClock(now);
      if (now >= deadline) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [deadline]);

  useEffect(() => {
    if (remaining === 0 && deadline > mountedAt) announce('Retry is available.');
    if (remaining > 0 && remaining % 5 === 0) announce(`Retry in ${remaining} seconds.`);
  }, [announce, remaining, deadline, mountedAt]);

  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-10"
      disabled={isRetrying || remaining > 0}
      aria-busy={isRetrying || undefined}
      onClick={onRetry}
    >
      {isRetrying && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
      {isRetrying ? 'Retrying…' : remaining ? `Retry in ${remaining}s` : label}
    </Button>
  );
}
