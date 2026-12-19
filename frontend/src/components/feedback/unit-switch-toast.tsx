'use client';

import { toast } from 'sonner';

import { unitSymbols, type TemperatureUnit } from '@/lib/default-unit';
import { errorView, type AppErrorView } from '@/lib/errors';

import { ErrorState } from './error-state';

export function showUnitSwitchFailure(
  wanted: TemperatureUnit,
  previous: TemperatureUnit,
  retry: () => void,
  error?: AppErrorView,
) {
  const message = `Couldn't switch to ${unitSymbols[wanted]}. Still showing ${unitSymbols[previous]}.`;
  if (error?.kind === 'rate-limited') {
    toast.custom(
      (id) => (
        <ErrorState
          variant="compact"
          error={errorView('rate-limited', { ...error, title: message })}
          onRetry={() => {
            toast.dismiss(id);
            retry();
          }}
        />
      ),
      { duration: Infinity },
    );
  } else {
    toast.error(message, { id: 'unit-switch', action: { label: 'Retry', onClick: retry } });
  }
}
