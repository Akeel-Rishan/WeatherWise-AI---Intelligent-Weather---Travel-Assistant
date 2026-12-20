import type { Metadata } from 'next';
import { Suspense } from 'react';

import { AssistantPage, AssistantSkeleton } from '@/components/assistant/assistant-page';

export const metadata: Metadata = { title: 'AI Assistant' };

export default function AssistantRoute() {
  return (
    <Suspense fallback={<AssistantSkeleton />}>
      <AssistantPage />
    </Suspense>
  );
}
