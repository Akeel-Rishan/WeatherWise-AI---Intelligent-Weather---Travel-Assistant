import { LocateFixed, Search } from 'lucide-react';

import { Logo } from '@/components/layout/logo';
import { MobileNav } from '@/components/layout/mobile-nav';
import { SettingsMenu } from '@/components/layout/settings-menu';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { UnitSelector } from '@/components/layout/unit-selector';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function Topbar() {
  return (
    <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur-md">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3 px-4 py-3 sm:min-h-[68px] sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4 md:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)_minmax(13rem,1fr)] xl:px-8">
        <div className="flex min-w-0 items-center gap-1 sm:gap-2 lg:hidden">
          <MobileNav />
          <Logo compact />
        </div>
        <div className="relative col-span-2 col-start-1 row-start-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1">
          {/* TODO(Location Search): wire the query and keyboard shortcut to the location picker. */}
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            readOnly
            aria-label="Location search"
            placeholder="Search city, postal code or coordinates…"
            className="h-10 rounded-xl bg-muted/60 pr-3 pl-10 text-sm lg:pr-11"
          />
          <Kbd
            aria-hidden="true"
            className="absolute top-1/2 right-2.5 hidden -translate-y-1/2 lg:inline-flex"
          >
            /
          </Kbd>
        </div>
        <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-1 sm:col-start-3">
          <div className="hidden sm:block">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Use my location"
                  aria-disabled="true"
                  className="size-10 cursor-not-allowed text-muted-foreground"
                >
                  <LocateFixed aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Coming soon</TooltipContent>
            </Tooltip>
          </div>
          <UnitSelector />
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <SettingsMenu />
        </div>
      </div>
    </header>
  );
}
