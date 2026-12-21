'use client';

import { Activity, Check, CircleAlert } from 'lucide-react';

import { ErrorState } from '@/components/feedback/error-state';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useBackendHealth } from '@/hooks/use-backend-health';
import { useOnlineStatus } from '@/hooks/use-online-status';

export function SystemStatus({ compact = false }: { compact?: boolean } = {}) {
  const online = useOnlineStatus();
  const health = useBackendHealth({ pollFailures: compact });
  const isChecking = health.isPending || (health.isError && health.isFetching);

  if (compact) {
    return (
      <div className="flex min-h-7 flex-wrap items-center gap-x-2 text-xs text-content-muted">
        {!online ? null : isChecking ? (
          <>Checking API…</>
        ) : health.isError ? (
          <>
            <CircleAlert aria-hidden="true" className="size-3.5 text-danger-text" /> API
            disconnected
          </>
        ) : (
          <>
            <Check aria-hidden="true" className="size-3.5 text-success-text" /> API connected{' '}
            <span aria-hidden="true">·</span> uptime {Math.floor(health.data.uptime)}s
          </>
        )}
      </div>
    );
  }

  return (
    <Card
      aria-labelledby="system-status-heading"
      className="gap-0 rounded-2xl p-4 shadow-xs sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border bg-muted text-muted-foreground">
            <Activity aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </span>
          <div>
            <h2 id="system-status-heading" className="text-sm font-semibold">
              System status
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">WeatherWise API</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!online ? null : isChecking ? (
            <span className="flex items-center gap-2">
              <Skeleton aria-hidden="true" className="h-5 w-8 rounded-full" />
              <span className="text-xs text-muted-foreground">Checking…</span>
            </span>
          ) : health.isError ? (
            <Badge className="gap-1 border border-danger-text/20 bg-danger-surface text-danger-text">
              <CircleAlert aria-hidden="true" /> Disconnected
            </Badge>
          ) : (
            <>
              <Badge className="gap-1 border border-success-text/20 bg-success-surface text-success-text">
                <Check aria-hidden="true" /> Connected
              </Badge>
              <span className="text-xs text-muted-foreground tabular-nums">
                Uptime {Math.floor(health.data.uptime)}s
              </span>
            </>
          )}
        </div>
      </div>
      {online && health.isError && (
        <ErrorState
          error={health.error}
          variant="inline"
          className="mt-3 border-t"
          isRetrying={health.isFetching}
          onRetry={() => void health.refetch()}
        />
      )}
    </Card>
  );
}
