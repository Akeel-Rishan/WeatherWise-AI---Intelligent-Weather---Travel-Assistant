'use client';

import { useIsMutating } from '@tanstack/react-query';
import {
  ExternalLink,
  Eye,
  LoaderCircle,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { useRefreshRecord } from '@/hooks/use-refresh-record';
import { buildExplorerHref } from '@/lib/history/explorer-link';
import { historyKeys } from '@/lib/query-keys';
import type { SavedRecordSummary } from '@/types/history';

export type OpenRecordDialog = (
  record: SavedRecordSummary,
  mode: 'edit' | 'delete',
  trigger: HTMLButtonElement | null,
) => void;

export function useRecordBusy(id: string) {
  return useIsMutating({ mutationKey: historyKeys.mutation(id), exact: true }) > 0;
}

export function RecordRowActions({
  record,
  onDialog,
  preview = false,
}: {
  record: SavedRecordSummary;
  onDialog: OpenRecordDialog;
  preview?: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const openingDialog = useRef(false);
  const online = useOnlineStatus();
  const refresh = useRefreshRecord(record);
  const busy = useRecordBusy(record.id);
  const blocked = !online || busy;
  const detail = `/history/saved/${record.id}`;

  function open(mode: 'edit' | 'delete') {
    openingDialog.current = true;
    onDialog(record, mode, trigger.current);
  }

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              ref={trigger}
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Actions for ${record.location.name}`}
              aria-busy={busy}
              className="relative z-10 size-11"
            >
              {refresh.pending ? (
                <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
              ) : (
                <MoreHorizontal aria-hidden />
              )}
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>
          {online ? 'Record actions' : 'Reconnect to edit, refresh or delete records.'}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={(event) => {
          if (openingDialog.current) {
            event.preventDefault();
            openingDialog.current = false;
          }
        }}
      >
        <DropdownMenuItem asChild className="min-h-11">
          <Link prefetch={false} href={detail}>
            <Eye aria-hidden />
            View
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem disabled={blocked} className="min-h-11" onSelect={() => open('edit')}>
          <Pencil aria-hidden />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link prefetch={false} href={buildExplorerHref(record)}>
            <ExternalLink aria-hidden />
            Open in Explorer
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={blocked}
          className="min-h-11"
          onSelect={() => {
            if (!preview) void refresh.refresh();
          }}
        >
          <RefreshCw aria-hidden />
          Refresh data
        </DropdownMenuItem>
        {/* Phase 3.4: add Export for this record. */}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={blocked}
          variant="destructive"
          className="min-h-11"
          onSelect={() => open('delete')}
        >
          <Trash2 aria-hidden />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
