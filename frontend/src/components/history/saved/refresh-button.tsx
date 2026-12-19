'use client';

import { LoaderCircle, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useOnlineStatus } from '@/hooks/use-online-status';

export function RefreshButton({
  onRefresh,
  pending,
  blocked = false,
}: {
  onRefresh: () => void;
  pending: boolean;
  blocked?: boolean;
}) {
  const online = useOnlineStatus();
  const Icon = pending ? LoaderCircle : RefreshCw;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex" tabIndex={!online ? 0 : undefined}>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            aria-busy={pending}
            disabled={!online || pending || blocked}
            onClick={onRefresh}
          >
            <Icon aria-hidden className={pending ? 'motion-safe:animate-spin' : undefined} />
            {pending ? 'Refreshing…' : 'Refresh data'}
          </Button>
        </span>
      </TooltipTrigger>
      {!online && <TooltipContent>Reconnect to refresh weather data.</TooltipContent>}
    </Tooltip>
  );
}
