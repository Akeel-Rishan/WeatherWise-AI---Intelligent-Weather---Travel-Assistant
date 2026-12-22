'use client';

import { Activity } from 'lucide-react';
import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAiStatus } from '@/hooks/use-ai-status';
import { useBackendHealth } from '@/hooks/use-backend-health';
import { useDelayedLoading } from '@/hooks/use-delayed-loading';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { ExternalLink } from './external-link';

type StatusProps = { version: string; apiDocs?: string; repository?: string };
type StatusRowsProps = StatusProps & { apiState: string; aiState: string; loading?: boolean };

export function AboutStatusRows({
  version,
  apiDocs,
  repository,
  apiState,
  aiState,
  loading,
}: StatusRowsProps) {
  return (
    <Card className="gap-3 p-4 sm:p-5">
      <dl className="grid min-w-0 divide-y text-sm">
        {[
          ['API', apiState],
          ['AI assistant', aiState],
          [
            'App version',
            process.env.NEXT_PUBLIC_COMMIT_SHA && process.env.NEXT_PUBLIC_COMMIT_SHA !== 'dev'
              ? `${version} · ${process.env.NEXT_PUBLIC_COMMIT_SHA.slice(0, 7)}`
              : version,
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 py-1.5"
          >
            <dt className="flex items-center gap-2 font-medium">
              {label === 'API' && (
                <Activity aria-hidden="true" className="size-4 text-brand-text" />
              )}
              {label}
            </dt>
            <dd className="flex min-h-6 items-center gap-2 text-content-muted">
              {loading && value === 'Checking' && (
                <Skeleton aria-hidden="true" className="h-3 w-7" />
              )}
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {(apiDocs || repository) && (
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {apiDocs && <ExternalLink href={apiDocs}>API documentation</ExternalLink>}
          {repository && <ExternalLink href={repository}>Repository</ExternalLink>}
        </div>
      )}
    </Card>
  );
}

function LiveStatus(props: StatusProps) {
  const online = useOnlineStatus();
  const health = useBackendHealth({ pollFailures: true, enabled: online });
  const ai = useAiStatus({ enabled: online });
  const loading = useDelayedLoading(online && (health.isPending || ai.isPending));
  const apiState = !online
    ? 'Offline'
    : health.isError
      ? 'Unreachable'
      : health.isPending
        ? 'Checking'
        : 'Connected';
  const aiState = !online
    ? 'Offline'
    : health.isError || ai.isError
      ? 'Fallback only'
      : ai.isPending
        ? 'Checking'
        : ai.data?.available
          ? 'Available'
          : 'Fallback only';
  return <AboutStatusRows {...props} apiState={apiState} aiState={aiState} loading={loading} />;
}

export function AboutSystemStatus(props: StatusProps) {
  return (
    <SectionErrorBoundary label="system status">
      <LiveStatus {...props} />
    </SectionErrorBoundary>
  );
}
