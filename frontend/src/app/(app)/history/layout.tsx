import { History } from 'lucide-react';
import type { ReactNode } from 'react';

import { HistorySubnav } from '@/components/history/history-subnav';
import { PageHeader } from '@/components/layout/page-header';

export default function HistoryLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageHeader
        title="Weather History"
        description="Explore past weather by location and date."
        icon={History}
      />
      <HistorySubnav />
      {children}
    </>
  );
}
