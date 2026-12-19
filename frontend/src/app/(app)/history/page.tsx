import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ExplorerPage } from '@/components/history/explorer-page';
import { ExplorerSkeleton } from '@/components/history/explorer-skeleton';

export const metadata: Metadata = { title: 'Weather History' };

export default function WeatherHistoryPage() {
  return (
    <Suspense fallback={<ExplorerSkeleton withForm />}>
      <ExplorerPage />
    </Suspense>
  );
}
