'use client';
import { Check, ChevronDown, X } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useNow } from '@/hooks/use-now';
import { unitSymbol } from '@/lib/chat/card-adapters';
import { formatRelativeTime } from '@/lib/relative-time';
import type { ChatResponse } from '@/types/chat';
import { GroundingBadge } from './grounding-badge';

export function MessageDetails({ response }: { response: ChatResponse }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const now = useNow();
  const { sources, toolsUsed, interpretation, grounding, mode } = response;
  return (
    <div>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 px-2 text-content-muted"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        Details <ChevronDown aria-hidden="true" className={open ? 'rotate-180' : undefined} />
      </Button>
      <div
        id={id}
        hidden={!open}
        className="space-y-2 rounded-xl border bg-background/60 p-3 text-xs [overflow-wrap:anywhere]"
      >
        <p className="font-semibold">How I got this</p>
        <p className="text-content-muted">
          {[
            `Location: ${interpretation.location?.displayName.text ?? '—'}`,
            `When: ${interpretation.when ?? '—'}`,
            `Units: ${unitSymbol(interpretation.unit)}`,
          ].join(' · ')}
        </p>
        {sources.length > 0 && (
          <ul aria-label="Sources" className="space-y-1">
            {sources.map((source, index) => (
              <li key={index}>
                {source.name}
                {source.location && ` · ${source.location.displayName.text}`}
                {source.fetchedAt && (
                  <time
                    className="text-content-muted"
                    dateTime={source.fetchedAt}
                    title={new Date(source.fetchedAt).toLocaleString()}
                  >
                    {' '}
                    · Fetched {formatRelativeTime(source.fetchedAt, now)}
                  </time>
                )}
                {source.cached && ' · Cached'}
                {source.stale && ' · Saved data'}
              </li>
            ))}
          </ul>
        )}
        {toolsUsed.length > 0 && (
          <ul aria-label="Tools used" className="space-y-1">
            {toolsUsed.map((tool, index) => (
              <li key={index} className="flex items-start gap-1.5">
                {tool.ok ? (
                  <Check className="size-3 shrink-0" aria-hidden="true" />
                ) : (
                  <X className="size-3 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {tool.label}{' '}
                  <span className="text-content-muted">· {tool.ok ? 'OK' : 'Failed'}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {mode === 'ai' && grounding.status === 'verified' && <GroundingBadge />}
        {process.env.NODE_ENV === 'development' && (
          <p className="text-content-muted">Response time {response.usage.latencyMs} ms</p>
        )}
      </div>
    </div>
  );
}
