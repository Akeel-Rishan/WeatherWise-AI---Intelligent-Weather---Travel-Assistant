import { Map } from 'lucide-react';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PageHeader } from '@/components/layout/page-header';
import { MapSkeleton } from '@/components/map/map-skeleton';
import { WeatherMapPageContent } from '@/components/map/weather-map-page';
import { MAP_LAYOUT } from '@/lib/map/constants';

export const metadata: Metadata = { title: 'Weather Map' };

export default function WeatherMapPage() {
  return (
    <>
      <PageHeader title="Weather Map" description="Explore weather across locations." icon={Map} />
      <Suspense
        fallback={
          <div className={MAP_LAYOUT}>
            <MapSkeleton />
          </div>
        }
      >
        <WeatherMapPageContent />
      </Suspense>
    </>
  );
}
