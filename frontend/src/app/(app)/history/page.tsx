import { History } from 'lucide-react';
import type { Metadata } from 'next';

import { ComingSoon } from '@/components/layout/coming-soon';
import { PageHeader } from '@/components/layout/page-header';

export const metadata: Metadata = { title: 'Weather History' };

export default function WeatherHistoryPage() {
  return (
    <>
      <PageHeader
        title="Weather History"
        description="Revisit the weather for previous dates and locations."
        icon={History}
      />
      <ComingSoon
        title="Historical conditions"
        description="Look up past weather and compare conditions over time."
        icon={History}
      />
    </>
  );
}
