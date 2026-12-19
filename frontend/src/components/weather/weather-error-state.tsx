'use client';

import { CloudOff, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { focusLocationSearch } from '@/lib/focus-location-search';
import { ApiError } from '@/types/api';

export function getWeatherErrorMessage(error: Error | null) {
  if (error instanceof ApiError) {
    if (error.code === 'NETWORK_ERROR')
      return "Can't reach the weather service. Check your connection.";
    if (error.status === 429) return 'Too many requests. Please wait a moment.';
    if (error.status === 502 || error.status === 504)
      return "The weather provider isn't responding right now.";
    if (error.status === 400) return "That location can't be used for a forecast.";
  }
  return "Weather couldn't load. Please try again.";
}

export function WeatherErrorState({
  error,
  onRetry,
  fetching,
}: {
  error: Error | null;
  onRetry: () => void;
  fetching: boolean;
}) {
  return (
    <Card
      aria-labelledby="weather-error-heading"
      className="items-start gap-3 rounded-2xl p-5 sm:p-7"
    >
      <span className="grid size-11 place-items-center rounded-xl border bg-muted text-content-muted">
        <CloudOff aria-hidden="true" className="size-5" />
      </span>
      <h2 id="weather-error-heading" className="text-lg font-semibold">
        Weather unavailable
      </h2>
      <p role="status" className="text-sm text-content-muted">
        {getWeatherErrorMessage(error)}
      </p>
      <div className="mt-1 flex flex-wrap gap-2">
        <Button type="button" className="min-h-11 rounded-xl" onClick={onRetry} disabled={fetching}>
          <RefreshCw aria-hidden="true" /> Retry
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 max-w-full rounded-xl"
          onClick={focusLocationSearch}
        >
          Choose another location
        </Button>
      </div>
    </Card>
  );
}
