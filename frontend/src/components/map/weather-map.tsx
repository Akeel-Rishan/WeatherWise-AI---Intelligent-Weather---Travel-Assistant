'use client';

import dynamic from 'next/dynamic';

import { SectionErrorBoundary } from '@/components/feedback/section-error-boundary';
import { MAP_HEIGHT } from '@/lib/map/constants';
import { cn } from '@/lib/utils';

import { MapSkeleton } from './map-skeleton';
import type { WeatherMapProps } from './map-types';

const FullMap = dynamic(
  () => import('./weather-map-inner').then(({ WeatherMapInner }) => WeatherMapInner),
  {
    ssr: false,
    loading: () => <MapSkeleton />,
  },
);
const PreviewMap = dynamic(
  () => import('./weather-map-inner').then(({ WeatherMapInner }) => WeatherMapInner),
  {
    ssr: false,
    loading: () => <MapSkeleton variant="preview" />,
  },
);

export function WeatherMap(props: WeatherMapProps) {
  const Map = props.variant === 'full' ? FullMap : PreviewMap;
  return (
    <div className={cn('relative isolate z-0 min-w-0', MAP_HEIGHT[props.variant])}>
      <SectionErrorBoundary label="the map" retryLabel="Reload map">
        <Map {...props} />
      </SectionErrorBoundary>
    </div>
  );
}
