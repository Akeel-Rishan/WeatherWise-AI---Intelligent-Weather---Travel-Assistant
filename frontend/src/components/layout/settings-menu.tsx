'use client';

import { Keyboard, Monitor, RotateCcw, Settings, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';

import { ThemeOptions } from '@/components/layout/theme-toggle';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useSettingsStore } from '@/stores/settings-store';
import { useUiStore } from '@/stores/ui-store';

export function SettingsMenu() {
  function confirmReset() {
    toast('Reset local data?', {
      id: 'confirm-reset-local-data',
      description: 'This restores the default temperature unit and sidebar layout.',
      duration: 10_000,
      action: {
        label: 'Reset',
        onClick: () => {
          useSettingsStore.getState().reset();
          useUiStore.getState().reset();
          useSettingsStore.persist?.clearStorage();
          useUiStore.persist?.clearStorage();
          toast.success('Local data reset');
        },
      },
      cancel: { label: 'Cancel', onClick: () => {} },
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label="Settings" className="size-10">
          <Settings aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="min-h-10 gap-2 sm:hidden">
            <Monitor aria-hidden="true" className="size-4" /> Theme
          </DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent className="min-w-32">
              <ThemeOptions />
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
        <DropdownMenuItem disabled>
          <SlidersHorizontal aria-hidden="true" /> Preferences
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <Keyboard aria-hidden="true" /> Keyboard shortcuts
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={confirmReset}>
          <RotateCcw aria-hidden="true" /> Reset local data
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
