import { Map } from 'lucide-react';
import type { Metadata } from 'next';

import { ComingSoon } from '@/components/layout/coming-soon';
import { PageHeader } from '@/components/layout/page-header';

export const metadata: Metadata = { title: 'Weather Map' };

export default function WeatherMapPage() {
  return (
    <>
      <PageHeader title="Weather Map" description="Explore weather across locations." icon={Map} />
      <ComingSoon
        title="Interactive map"
        description="Browse weather layers and compare conditions across regions."
        icon={Map}
      />
    </>
  );
}
