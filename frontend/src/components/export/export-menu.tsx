'use client';

import { Download } from 'lucide-react';

import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { useExport } from '@/hooks/use-export';
import { useOnlineStatus } from '@/hooks/use-online-status';
import type { ExportOptions } from '@/lib/api/export';

import { ExportButtonMenu } from './export-button-menu';

type MenuProps = {
  urlFor: (options: ExportOptions) => string;
  disabled?: boolean;
  disabledReason?: string;
};

const choices = [
  {
    label: 'CSV (daily data)',
    description: 'For spreadsheets and analysis',
    options: { format: 'csv', layout: 'data' },
  },
  {
    label: 'CSV (report with summary)',
    description: 'Readable report with statistics',
    options: { format: 'csv', layout: 'report' },
  },
  { label: 'JSON', description: 'Full structured data', options: { format: 'json' } },
] as const;

function ButtonExportMenu({
  urlFor,
  disabled,
  disabledReason,
  onRefreshRecord,
}: MenuProps & { onRefreshRecord?: () => void }) {
  const { start, preparing } = useExport(onRefreshRecord);
  const online = useOnlineStatus();
  return (
    <ExportButtonMenu
      preparing={preparing}
      disabledReason={
        !online
          ? 'Reconnect to export data.'
          : (disabledReason ?? (disabled ? 'Export is unavailable.' : undefined))
      }
    >
      {choices.map(({ label, description, options }) => (
        <DropdownMenuItem
          key={label}
          className="min-h-11 items-start gap-2 p-2"
          disabled={preparing}
          onSelect={() => void start(urlFor(options))}
        >
          <span className="grid gap-0.5">
            <span className="font-medium">{label}</span>
            <span className="text-xs text-content-muted">{description}</span>
          </span>
        </DropdownMenuItem>
      ))}
      {/* PDF and future formats can add entries to choices when the API supports them. */}
    </ExportButtonMenu>
  );
}

type ExportMenuProps = MenuProps &
  (
    | { variant?: 'button'; onRefreshRecord?: () => void }
    | { variant: 'menu-items'; download: ReturnType<typeof useExport> }
  );

export function ExportMenu(props: ExportMenuProps) {
  if (props.variant !== 'menu-items') return <ButtonExportMenu {...props} />;
  return <RowExportItems {...props} />;
}

function RowExportItems({
  urlFor,
  download,
  disabled,
  disabledReason,
}: MenuProps & { download: ReturnType<typeof useExport> }) {
  const online = useOnlineStatus();
  const unavailable = disabled || !online || download.preparing || Boolean(disabledReason);
  return (
    <>
      {(['csv', 'json'] as const).map((format) => (
        <DropdownMenuItem
          key={format}
          className="min-h-11"
          disabled={unavailable}
          title={disabledReason}
          onSelect={() => void download.start(urlFor({ format }))}
        >
          <Download aria-hidden /> Export {format.toUpperCase()}
        </DropdownMenuItem>
      ))}
    </>
  );
}
