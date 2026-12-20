import { Suspense } from 'react';
import type { Metadata } from 'next';
import { DestinationComparison } from '@/components/compare/destination-comparison';
import { CompareSkeleton } from '@/components/compare/compare-skeleton';

export const metadata: Metadata = { title: { absolute: 'Compare destinations · WeatherWise AI' } };
export default function ComparePage() {
  return (
    <Suspense fallback={<CompareSkeleton />}>
      <DestinationComparison />
    </Suspense>
  );
}
