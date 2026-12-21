'use client';

import type { RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/kbd';
import { shortcuts } from '@/lib/shortcuts';

const scopes = [...new Set(shortcuts.map((shortcut) => shortcut.scope))];

export function KeyboardShortcutsDialog({
  open,
  onOpenChange,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          trigger.current?.focus();
        }}
      >
        <DialogTitle className="text-lg font-semibold">Keyboard shortcuts</DialogTitle>
        <DialogDescription className="text-sm text-content-muted">
          Turn off single-key shortcuts in Settings to disable the global slash shortcut.
        </DialogDescription>
        {scopes.map((scope) => (
          <section key={scope} aria-label={scope}>
            <p className="mb-1 text-sm font-semibold">{scope}</p>
            <ul className="grid gap-2 text-sm">
              {shortcuts
                .filter((shortcut) => shortcut.scope === scope)
                .map((shortcut) => (
                  <li key={shortcut.id} className="flex flex-wrap justify-between gap-2">
                    {shortcut.description}
                    <span className="flex flex-wrap gap-1">
                      {shortcut.keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        <Button className="justify-self-end" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      </DialogContent>
    </Dialog>
  );
}
