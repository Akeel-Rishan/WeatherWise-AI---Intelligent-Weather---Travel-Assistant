'use client';

import { toast } from 'sonner';

import { Card } from '@/components/ui/card';
import { popularLocations } from '@/config/popular-locations';
import type { MapPointDetails } from '@/hooks/use-map-point';
import { colomboWeather } from '@/test/fixtures/weather/fixtures';
import { ApiError } from '@/types/api';

import { MapSkeleton } from './map-skeleton';
import { MapStatusNotice } from './map-status-notice';
import { PointDetailsPanel } from './point-details-panel';
import { PointWeatherSummary } from './point-weather-summary';

const base: MapPointDetails = {
  location: popularLocations[0],
  point: { lat: 6.9271, lon: 79.8612 },
  status: 'loading',
  weather: {
    data: undefined,
    error: null,
    isLoading: true,
    isError: false,
    isFetching: false,
    isPlaceholderData: false,
    refetch: async () => undefined,
  },
  reverse: { isLoading: true, isError: false, isFetching: false },
};
const states: MapPointDetails[] = [
  base,
  {
    ...base,
    status: 'error',
    weather: {
      ...base.weather,
      isLoading: false,
      isError: true,
      error: new ApiError({ code: 'UPSTREAM_ERROR', message: 'Provider unavailable' }, 502),
    },
    reverse: { ...base.reverse, isLoading: false },
  },
  {
    ...base,
    status: 'ready',
    weather: {
      ...base.weather,
      isLoading: false,
      data: { ...colomboWeather, meta: { ...colomboWeather.meta, stale: true } },
    },
    reverse: { ...base.reverse, isLoading: false },
  },
];
export function MapStatePlayground() {
  return (
    <section aria-labelledby="map-states" className="grid min-w-0 gap-3">
      <h2 id="map-states" className="text-lg font-semibold">
        Weather Map
      </h2>
      <div className="relative isolate">
        <MapSkeleton variant="preview" />
        <MapStatusNotice failure="network" overlay onRetry={() => toast.info('Retry requested')} />
      </div>
      <PointDetailsPanel />
      <div className="grid min-w-0 gap-3 sm:grid-cols-3">
        {states.map((details) => (
          <Card key={details.status} className="min-w-0 p-3">
            <PointWeatherSummary details={details} variant="compact" />
          </Card>
        ))}
      </div>
    </section>
  );
}
