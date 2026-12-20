import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ActivitiesPlanner } from '@/components/planner/activities-planner';
import { PlannerSkeleton } from '@/components/planner/planner-skeleton';

export const metadata: Metadata = { title: 'Travel Planner' };

export default function TravelPlannerPage() {
  return (
    <Suspense fallback={<PlannerSkeleton />}>
      <ActivitiesPlanner />
    </Suspense>
  );
}
