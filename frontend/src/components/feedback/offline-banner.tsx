'use client';

import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

import { useOnlineStatus } from '@/hooks/use-online-status';
import { errorView } from '@/lib/errors';

import { ErrorState } from './error-state';
import { useAnnounce } from './live-region';

const offline = errorView('offline', {
  title: "You're offline. Showing saved data where available.",
  message: '',
});

export function OfflineBanner({ online: preview }: { online?: boolean } = {}) {
  const connected = useOnlineStatus();
  const online = preview ?? connected;
  const previous = useRef(true);
  const announce = useAnnounce();

  useEffect(() => {
    if (preview !== undefined || previous.current === online) return;
    previous.current = online;
    if (online) toast.success('Back online', { duration: 2000 });
    else announce(offline.title);
  }, [announce, online, preview]);

  if (online) return null;
  return (
    <section aria-label="Connection status" className="app-canvas px-4 pt-3 md:px-6 xl:px-8">
      <ErrorState error={offline} variant="banner" className="mx-auto max-w-7xl" />
    </section>
  );
}
