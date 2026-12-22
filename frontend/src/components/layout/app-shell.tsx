'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

import { OfflineBanner } from '@/components/feedback/offline-banner';
import { BackendWarmupBanner } from '@/components/feedback/backend-warmup-banner';
import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { RouteFocus } from '@/components/layout/route-focus';
import { useShellInsets } from '@/hooks/use-shell-insets';
import { useHydrated } from '@/hooks/use-hydrated';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';
import { useLocationStore } from '@/stores/location-store';

export function AppShell({ children }: { children: ReactNode }) {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const isAssistant = usePathname() === '/assistant';
  const hydrated = useHydrated(useLocationStore.persist);
  useShellInsets(isAssistant);

  return (
    <div
      data-app-shell
      data-hydrated={hydrated || undefined}
      data-assistant-shell={isAssistant || undefined}
      className={cn(
        'flex flex-col motion-safe:transition-[padding-left] motion-safe:duration-(--motion-base)',
        isAssistant ? 'h-[var(--assistant-viewport,100dvh)] overflow-hidden' : 'min-h-dvh',
        collapsed ? 'lg:pl-[72px]' : 'lg:pl-[264px]',
      )}
    >
      <a
        href="#main-content"
        className="sr-only rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to main content
      </a>
      <Sidebar />
      <Topbar />
      <OfflineBanner />
      <BackendWarmupBanner />
      <div className="app-canvas min-h-0 min-w-0 flex-1">
        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'mx-auto max-w-7xl p-4 focus-visible:-outline-offset-2 md:p-6 xl:p-8',
            isAssistant && 'h-full min-h-0 py-2 md:py-3 xl:py-4',
          )}
        >
          {children}
          <RouteFocus />
        </main>
      </div>
      {!isAssistant && (
        <footer
          data-shell-footer
          className="mx-auto w-full max-w-7xl px-4 py-2 text-xs text-content-muted md:px-6 xl:px-8"
        >
          WeatherWise AI
        </footer>
      )}
    </div>
  );
}
