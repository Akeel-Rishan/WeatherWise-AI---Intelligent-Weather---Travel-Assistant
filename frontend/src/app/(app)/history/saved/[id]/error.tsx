'use client';

import { ErrorState } from '@/components/feedback/error-state';
import { SavedRecordsBackLink } from '@/components/history/saved/record-detail-header';
import { useSavedRecordsBackLink } from '@/hooks/use-history-list-state';

export default function SavedRecordError({ error, reset }: { error: Error; reset: () => void }) {
  const back = useSavedRecordsBackLink();
  return (
    <div className="grid gap-3">
      <SavedRecordsBackLink href={back} />
      <ErrorState variant="card" error={error} onRetry={reset} />
    </div>
  );
}
