import type { ReactNode } from 'react';
import { Compass } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { PlannerTabs } from '@/components/planner/planner-tabs';

export default function TravelPlannerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-4 sm:gap-6">
      <PageHeader
        title="Travel Planner"
        description="Find a time for outdoor activities using the local forecast."
        icon={Compass}
      />
      <PlannerTabs />
      {children}
    </div>
  );
}
