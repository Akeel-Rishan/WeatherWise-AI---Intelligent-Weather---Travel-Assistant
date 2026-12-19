'use client';

import { DropdownMenuItem, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { useExport } from '@/hooks/use-export';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { exportListUrl } from '@/lib/api/export';
import type { ListParams } from '@/lib/history/list-params';

import { ExportButtonMenu } from './export-button-menu';

// Mirrors the default cap for immediate feedback. The backend is authoritative.
const MAX_EXPORT_RECORDS = 500;

export function ListExportMenu({
  params,
  count,
  updating = false,
}: {
  params: ListParams;
  count?: number;
  updating?: boolean;
}) {
  const online = useOnlineStatus();
  const { start, preparing } = useExport();
  let disabledReason: string | undefined;
  if (!online) disabledReason = 'Reconnect to export data.';
  else if (updating || count === undefined) disabledReason = 'Waiting for matching records';
  else if (!count) disabledReason = 'No matching records to export';
  else if (count > MAX_EXPORT_RECORDS)
    disabledReason = `Too many records (${count}). Narrow your filters (max ${MAX_EXPORT_RECORDS}).`;
  return (
    <ExportButtonMenu disabledReason={disabledReason} preparing={preparing}>
      <DropdownMenuLabel>
        Export {count} matching {count === 1 ? 'record' : 'records'}
      </DropdownMenuLabel>
      {(['csv', 'json'] as const).map((format) => (
        <DropdownMenuItem
          key={format}
          className="min-h-11"
          disabled={preparing}
          onSelect={() => void start(exportListUrl(params, { format }))}
        >
          {format.toUpperCase()}
        </DropdownMenuItem>
      ))}
    </ExportButtonMenu>
  );
}
