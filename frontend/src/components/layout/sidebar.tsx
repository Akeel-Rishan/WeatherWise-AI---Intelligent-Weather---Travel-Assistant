'use client';

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';

import { Logo } from '@/components/layout/logo';
import { PrimaryNav } from '@/components/layout/primary-nav';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';

export function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <aside
      data-app-navigation
      aria-label="Workspace sidebar"
      className={cn(
        'fixed inset-y-0 left-0 z-30 hidden flex-col overflow-hidden border-r bg-card motion-safe:transition-[width] motion-safe:duration-(--motion-base) lg:flex',
        collapsed ? 'w-[72px]' : 'w-[264px]',
      )}
    >
      <div className={cn('flex h-[69px] shrink-0 items-center', collapsed ? 'px-[17px]' : 'px-5')}>
        <Logo collapsed={collapsed} />
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="px-3 pt-4 pb-3">
          <PrimaryNav collapsed={collapsed} />
        </div>
      </ScrollArea>
      <div className="mt-auto px-3 pb-3">
        <Separator className="mb-3" />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              onClick={toggleSidebar}
              aria-label={toggleLabel}
              aria-expanded={!collapsed}
              className={cn(
                'h-10 w-full gap-3 text-muted-foreground',
                collapsed ? 'justify-center px-0' : 'justify-start px-3',
              )}
            >
              <ToggleIcon aria-hidden="true" className="size-[1.125rem]" strokeWidth={1.75} />
              {!collapsed && <span>Collapse sidebar</span>}
            </Button>
          </TooltipTrigger>
          {collapsed && <TooltipContent side="right">{toggleLabel}</TooltipContent>}
        </Tooltip>
      </div>
    </aside>
  );
}
