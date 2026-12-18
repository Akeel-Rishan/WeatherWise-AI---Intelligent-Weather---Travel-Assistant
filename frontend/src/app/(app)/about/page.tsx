import { Info } from 'lucide-react';
import type { Metadata } from 'next';

import { ComingSoon } from '@/components/layout/coming-soon';
import { PageHeader } from '@/components/layout/page-header';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <>
      <PageHeader title="About" description="Get to know WeatherWise AI." icon={Info} />
      <ComingSoon
        title="About WeatherWise AI"
        description="Learn how the app works and where its weather data comes from."
        icon={Info}
      />
    </>
  );
}
