'use client';

import type { ReactNode } from 'react';

import { OfflineBanner } from '@/components/feedback/offline-banner';
import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';

export function AppShell({ children }: { children: ReactNode }) {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);

  return (
    <div
      className={cn(
        'flex min-h-dvh flex-col motion-safe:transition-[padding-left] motion-safe:duration-200',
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
      <div className="app-canvas min-w-0 flex-1">
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto max-w-7xl scroll-mt-32 p-4 focus-visible:-outline-offset-2 sm:scroll-mt-20 md:p-6 xl:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
