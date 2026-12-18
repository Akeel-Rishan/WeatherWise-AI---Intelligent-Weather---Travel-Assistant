import { CloudSun, LayoutDashboard } from 'lucide-react';
import type { Metadata } from 'next';

import { ComingSoon } from '@/components/layout/coming-soon';
import { PageHeader } from '@/components/layout/page-header';
import { SystemStatus } from '@/components/layout/system-status';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Your starting point for weather and travel planning."
        icon={LayoutDashboard}
      />
      <div className="grid gap-4 sm:gap-6">
        <SystemStatus />
        <ComingSoon
          title="Local weather"
          description="Current conditions and your local forecast will appear here."
          icon={CloudSun}
        />
      </div>
    </>
  );
}
