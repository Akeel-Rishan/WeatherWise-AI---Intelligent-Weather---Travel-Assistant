import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ListSkeleton } from '@/components/history/saved/list-skeleton';
import { SavedRecordsPage } from '@/components/history/saved/saved-records-page';

export const metadata: Metadata = { title: 'Saved records' };

export default function SavedRecordsRoute() {
  return (
    <Suspense fallback={<ListSkeleton toolbar />}>
      <SavedRecordsPage />
    </Suspense>
  );
}
