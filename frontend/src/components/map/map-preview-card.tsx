'use client';

import { ArrowUpRight, Map } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toPinParam } from '@/lib/map/geo';
import type { Location } from '@/types/location';

import { MapSkeleton } from './map-skeleton';
import { WeatherMap } from './weather-map';

export function MapPreviewCard({ location }: { location: Location }) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const element = frame.current;
    if (!element || near || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          observer.disconnect();
          setNear(true);
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);
  return (
    <Card className="min-w-0 gap-3 rounded-2xl p-4" aria-labelledby="dashboard-map-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="dashboard-map-title" className="flex items-center gap-2 font-semibold">
          <Map className="size-4 text-brand-text" aria-hidden /> Location map
        </h2>
        <Button asChild variant="outline" className="min-h-10">
          <Link href="/map" prefetch={false}>
            Open full map <ArrowUpRight aria-hidden />
          </Link>
        </Button>
      </div>
      <div ref={frame} className="min-w-0">
        {near ? (
          <WeatherMap
            variant="preview"
            selected={location}
            onPin={(point) => router.push(`/map?pin=${toPinParam(point)}`)}
          />
        ) : (
          <MapSkeleton variant="preview" />
        )}
      </div>
    </Card>
  );
}
