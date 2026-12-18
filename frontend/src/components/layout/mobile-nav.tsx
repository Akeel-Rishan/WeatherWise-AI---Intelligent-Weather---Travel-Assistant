'use client';

import { Menu } from 'lucide-react';
import { useEffect } from 'react';

import { Logo } from '@/components/layout/logo';
import { PrimaryNav } from '@/components/layout/primary-nav';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useUiStore } from '@/stores/ui-store';

export function MobileNav() {
  const open = useUiStore((state) => state.mobileNavOpen);
  const setOpen = useUiStore((state) => state.setMobileNavOpen);
  const close = () => setOpen(false);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [setOpen]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open navigation"
          className="size-10 shrink-0"
        >
          <Menu aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        aria-describedby={undefined}
        className="w-[min(19rem,calc(100%_-_2rem))] gap-0 border-border bg-card"
      >
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="flex h-[69px] shrink-0 items-center border-b px-5">
          <Logo onNavigate={close} />
        </div>
        <ScrollArea className="min-h-0 flex-1">
          <div className="p-3">
            <PrimaryNav onNavigate={close} />
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
