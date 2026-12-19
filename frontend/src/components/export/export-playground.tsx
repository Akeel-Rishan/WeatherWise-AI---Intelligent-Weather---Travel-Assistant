'use client';

import { useState } from 'react';

import { ErrorState } from '@/components/feedback/error-state';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { errorView } from '@/lib/errors';

import { ExportButtonMenu } from './export-button-menu';

export function ExportPlayground() {
  const [failed, setFailed] = useState(true);
  return (
    <section className="grid min-w-0 gap-3" aria-labelledby="playground-export">
      <h2 id="playground-export" className="text-lg font-semibold">
        Export
      </h2>
      <div className="flex flex-wrap gap-2">
        <ExportButtonMenu>
          <DropdownMenuItem onSelect={() => setFailed(true)}>CSV (daily data)</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setFailed(true)}>
            CSV (report with summary)
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setFailed(true)}>JSON</DropdownMenuItem>
        </ExportButtonMenu>
        <ExportButtonMenu preparing>{null}</ExportButtonMenu>
        <ExportButtonMenu disabledReason="Waiting for updated data">{null}</ExportButtonMenu>
        <ExportButtonMenu disabledReason="Refresh the record to enable export">
          {null}
        </ExportButtonMenu>
        <ExportButtonMenu disabledReason="No matching records to export">{null}</ExportButtonMenu>
        <ExportButtonMenu disabledReason="Reconnect to export data.">{null}</ExportButtonMenu>
      </div>
      {failed && (
        <ErrorState
          variant="compact"
          error={errorView('network')}
          onRetry={() => setFailed(false)}
        />
      )}
    </section>
  );
}
