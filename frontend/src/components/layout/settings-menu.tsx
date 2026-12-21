'use client';

import { Keyboard, Monitor, RotateCcw, Settings } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { ThemeOptions } from '@/components/layout/theme-toggle';
import { KeyboardShortcutsDialog } from '@/components/layout/keyboard-shortcuts-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { isWeatherEffectsPreference, useSettingsStore } from '@/stores/settings-store';
import { useUiStore } from '@/stores/ui-store';

export function SettingsMenu() {
  const [showShortcuts, setShowShortcuts] = useState(false);
  const openingShortcuts = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const effects = useSettingsStore((state) => state.weatherEffects);
  const singleKey = useSettingsStore((state) => state.singleKeyShortcuts);
  function confirmReset() {
    toast('Reset local data?', {
      id: 'confirm-reset-local-data',
      description: 'This restores default units, layout, weather effects and shortcuts.',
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
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Settings"
            className="size-11"
          >
            <Settings aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          portalled={false}
          align="end"
          className="min-w-48"
          onCloseAutoFocus={(event) => {
            if (openingShortcuts.current) {
              event.preventDefault();
              openingShortcuts.current = false;
            }
          }}
        >
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="min-h-10 gap-2 sm:hidden">
              <Monitor aria-hidden="true" className="size-4" /> Theme
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-32">
              <ThemeOptions />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          <DropdownMenuLabel className="text-xs font-normal">Weather effects</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={effects}
            aria-label="Weather effects"
            onValueChange={(value) => {
              if (isWeatherEffectsPreference(value))
                useSettingsStore.getState().setWeatherEffects(value);
            }}
          >
            <DropdownMenuRadioItem value="auto">Auto</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="on">On</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="off">Off</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={singleKey}
            onCheckedChange={useSettingsStore.getState().setSingleKeyShortcuts}
          >
            <span>
              Single-key shortcuts
              <span className="block text-xs text-content-muted">
                Use / to focus location search.
              </span>
            </span>
          </DropdownMenuCheckboxItem>
          <DropdownMenuItem
            onSelect={() => {
              openingShortcuts.current = true;
              setShowShortcuts(true);
            }}
          >
            <Keyboard aria-hidden="true" /> Keyboard shortcuts
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={confirmReset}>
            <RotateCcw aria-hidden="true" /> Reset local data
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <KeyboardShortcutsDialog
        open={showShortcuts}
        onOpenChange={setShowShortcuts}
        trigger={trigger}
      />
    </>
  );
}
