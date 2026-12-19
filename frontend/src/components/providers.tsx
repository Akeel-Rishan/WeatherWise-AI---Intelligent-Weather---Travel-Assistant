'use client';

import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { type ReactNode, useEffect, useState } from 'react';

import { Toaster } from '@/components/ui/sonner';
import { LiveRegion } from '@/components/feedback/live-region';
import { TooltipProvider } from '@/components/ui/tooltip';
import { createQueryClient } from '@/lib/query-client';
import { useLocationStore } from '@/stores/location-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useUiStore } from '@/stores/ui-store';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  useEffect(() => {
    onlineManager.setOnline(navigator.onLine);
    void useUiStore.persist?.rehydrate();
    void useSettingsStore.persist?.rehydrate();
    void useLocationStore.persist.rehydrate();
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="system" disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={250}>
          <LiveRegion>
            {children}
            <Toaster />
          </LiveRegion>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
