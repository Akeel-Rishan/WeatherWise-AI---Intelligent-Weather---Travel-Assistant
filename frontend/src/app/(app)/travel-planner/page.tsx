import { Compass } from 'lucide-react';
import type { Metadata } from 'next';

import { ComingSoon } from '@/components/layout/coming-soon';
import { PageHeader } from '@/components/layout/page-header';

export const metadata: Metadata = { title: 'Travel Planner' };

export default function TravelPlannerPage() {
  return (
    <>
      <PageHeader
        title="Travel Planner"
        description="Plan around the weather at your destination."
        icon={Compass}
      />
      <ComingSoon
        title="Trip planning"
        description="Compare forecast conditions for your destinations and travel dates."
        icon={Compass}
      />
    </>
  );
}
