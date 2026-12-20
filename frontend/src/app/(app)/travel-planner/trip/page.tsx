import { Suspense } from 'react';
import type { Metadata } from 'next';
import { TripPlanner } from '@/components/trip/trip-planner';
import { TripSkeleton } from '@/components/trip/trip-skeleton';
export const metadata: Metadata = { title: { absolute: 'Trip plan · WeatherWise AI' } };
export default function TripPage() {
  return (
    <Suspense fallback={<TripSkeleton />}>
      <TripPlanner />
    </Suspense>
  );
}
