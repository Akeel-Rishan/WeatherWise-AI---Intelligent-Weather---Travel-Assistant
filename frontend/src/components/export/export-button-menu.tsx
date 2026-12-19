'use client';

import { Download, LoaderCircle } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function ExportButtonMenu({
  children,
  disabledReason,
  preparing = false,
}: {
  children: ReactNode;
  disabledReason?: string;
  preparing?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (open && (preparing || disabledReason)) setOpen(false);
  const Icon = preparing ? LoaderCircle : Download;
  return (
    <DropdownMenu
      open={open && !disabledReason && !preparing}
      onOpenChange={(next) => {
        if (!next || (!disabledReason && !preparing)) setOpen(next);
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className="inline-flex"
            tabIndex={disabledReason ? 0 : undefined}
            aria-label={disabledReason}
          >
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 min-w-11 px-2.5 sm:px-3"
                disabled={Boolean(disabledReason) && !preparing}
                aria-label="Export data"
                aria-disabled={preparing || undefined}
                aria-busy={preparing || undefined}
                onPointerDown={(event) => {
                  if (preparing) event.preventDefault();
                }}
                onKeyDown={(event) => {
                  if (preparing && ['Enter', ' ', 'ArrowDown'].includes(event.key))
                    event.preventDefault();
                }}
              >
                <Icon aria-hidden className={preparing ? 'motion-safe:animate-spin' : undefined} />
                <span className="hidden sm:inline">Export</span>
              </Button>
            </DropdownMenuTrigger>
          </span>
        </TooltipTrigger>
        {disabledReason && <TooltipContent className="max-w-64">{disabledReason}</TooltipContent>}
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-48 max-w-[calc(100vw-2rem)]">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
