import { AlertTriangle, Clock, SearchX, ServerCrash, ShieldAlert, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { normalizeError, type AppErrorView } from '@/lib/errors';
import { cn } from '@/lib/utils';

import { ErrorReference } from './error-reference';
import { RetryButton } from './retry-button';

const icons = {
  offline: WifiOff,
  network: ServerCrash,
  timeout: Clock,
  'rate-limited': Clock,
  upstream: ServerCrash,
  validation: ShieldAlert,
  'not-found': SearchX,
  parse: AlertTriangle,
  unknown: AlertTriangle,
  ignore: AlertTriangle,
};

const layout = {
  card: 'flex-col rounded-2xl border bg-card p-5 shadow-xs sm:p-7',
  inline: 'items-start px-2 py-3',
  banner: 'flex-wrap items-center rounded-xl border bg-muted px-3 py-2 sm:px-4',
  compact: 'items-start rounded-xl border bg-card p-3',
};

export type ErrorStateVariant = keyof typeof layout;

export function ErrorState({
  error,
  variant,
  onRetry,
  retryLabel,
  secondaryAction,
  isRetrying,
  className,
  titleLevel = 'h2',
  footer,
  dynamic = false,
}: {
  error: unknown;
  variant: ErrorStateVariant;
  onRetry?: () => void;
  retryLabel?: string;
  secondaryAction?: { label: string; onClick: () => void };
  isRetrying?: boolean;
  className?: string;
  titleLevel?: 'h1' | 'h2' | 'h3';
  footer?: ReactNode;
  dynamic?: boolean;
}) {
  const view = isErrorView(error) ? error : normalizeError(error);
  if (view.kind === 'ignore') return null;

  const Icon = icons[view.kind];
  const Title = titleLevel;
  const reference = view.kind !== 'offline' && view.kind !== 'network' ? view.requestId : undefined;

  return (
    <div
      data-error-variant={variant}
      data-error-kind={view.kind}
      role={variant === 'banner' && dynamic ? 'alert' : undefined}
      className={cn('flex min-w-0 gap-3 text-foreground', layout[variant], className)}
    >
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-lg border bg-accent text-brand-text',
          variant === 'card' && 'size-11 rounded-xl',
        )}
      >
        <Icon
          aria-hidden="true"
          data-error-icon={view.kind}
          className="size-4"
          strokeWidth={1.75}
        />
      </span>
      <div className="min-w-0 flex-1">
        <Title className={cn('text-sm font-semibold', variant === 'card' && 'text-lg')}>
          {view.title}
        </Title>
        {view.message && (
          <p className="mt-0.5 text-sm leading-5 break-words text-content-muted">{view.message}</p>
        )}
        {reference && <ErrorReference value={reference} />}
      </div>
      {((onRetry && view.retryable) || secondaryAction || footer) && (
        <div className="flex max-w-full flex-wrap items-center gap-2">
          {onRetry && view.retryable && (
            <RetryButton
              onRetry={onRetry}
              label={retryLabel}
              isRetrying={isRetrying}
              retryAfterSeconds={view.retryAfterSeconds}
              retryAt={view.retryAt}
            />
          )}
          {secondaryAction && (
            <Button
              type="button"
              variant="ghost"
              className="min-h-10 max-w-full whitespace-normal"
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.label}
            </Button>
          )}
          {footer}
        </div>
      )}
    </div>
  );
}

function isErrorView(error: unknown): error is AppErrorView {
  return (
    typeof error === 'object' &&
    error !== null &&
    'kind' in error &&
    typeof error.kind === 'string' &&
    Object.hasOwn(icons, error.kind) &&
    'title' in error &&
    typeof error.title === 'string' &&
    'message' in error &&
    typeof error.message === 'string' &&
    'retryable' in error &&
    typeof error.retryable === 'boolean'
  );
}
