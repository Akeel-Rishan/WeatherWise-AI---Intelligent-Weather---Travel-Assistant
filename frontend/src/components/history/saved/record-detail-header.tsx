import { ArrowLeft, ExternalLink, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import type { MouseEvent, ReactNode } from 'react';

import { ExportMenu } from '@/components/export/export-menu';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { exportRecordUrl } from '@/lib/api/export';
import { buildExplorerHref } from '@/lib/history/explorer-link';
import { isDegraded } from '@/lib/history/format-record';
import type { SavedRecordSummary } from '@/types/history';

import { RecordBadges, RecordPlace } from './record-labels';
import { RecordRange } from './record-readouts';

export function SavedRecordsBackLink({ href }: { href: string }) {
  return (
    <Button asChild variant="ghost" className="min-h-11 w-fit text-content-muted">
      <Link href={href}>
        <ArrowLeft aria-hidden /> Saved records
      </Link>
    </Button>
  );
}

export function RecordDetailHeader({
  record,
  loading = false,
  blocked = false,
  offline = false,
  onEdit,
  onDelete,
  refresh,
  onRefreshExport,
}: {
  record: SavedRecordSummary;
  loading?: boolean;
  blocked?: boolean;
  offline?: boolean;
  onEdit?: (event: MouseEvent<HTMLButtonElement>) => void;
  onDelete?: (event: MouseEvent<HTMLButtonElement>) => void;
  refresh?: ReactNode;
  onRefreshExport?: () => void;
}) {
  const block = (button: ReactNode) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={offline ? 0 : undefined} className="inline-flex">
          {button}
        </span>
      </TooltipTrigger>
      {offline && <TooltipContent>Reconnect to change saved records.</TooltipContent>}
    </Tooltip>
  );
  return (
    <Card className="min-w-0 gap-4 rounded-2xl p-4 sm:p-5" aria-busy={loading || undefined}>
      <div className="grid min-w-0 gap-2.5">
        <RecordPlace record={record} heading />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-0 text-sm sm:pl-11.5">
          <RecordRange record={record} />
          <RecordBadges record={record} />
        </div>
      </div>
      <div className="flex min-h-11 flex-wrap gap-2">
        {loading ? (
          <Button type="button" variant="outline" className="min-h-11" disabled>
            Loading record…
          </Button>
        ) : (
          <>
            {block(
              <Button
                type="button"
                className="min-h-11"
                onClick={onEdit}
                disabled={blocked || offline}
              >
                <Pencil aria-hidden />
                Edit
              </Button>,
            )}
            {refresh}
            <Button asChild variant="outline" className="min-h-11">
              <Link href={buildExplorerHref(record)} prefetch={false}>
                <ExternalLink aria-hidden />
                Open in Explorer
              </Link>
            </Button>
            <ExportMenu
              urlFor={(options) => exportRecordUrl(record.id, options)}
              disabledReason={
                isDegraded(record) ? 'Refresh the record to enable export' : undefined
              }
              onRefreshRecord={onRefreshExport}
            />
            {block(
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 text-danger-text hover:bg-danger-surface hover:text-danger-text"
                onClick={onDelete}
                disabled={blocked || offline}
              >
                <Trash2 aria-hidden />
                Delete
              </Button>,
            )}
          </>
        )}
      </div>
    </Card>
  );
}
